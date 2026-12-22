'use client';

import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, apiBase, getTokens } from '@/lib/api';
import { ErrorNote } from './ui';

type Msg = { id: number; senderRole: 'customer' | 'store' | 'rider' | 'admin'; body: string; createdAt: string; mine: boolean; name?: string | null };
const WHO: Record<Msg['senderRole'], string> = { customer: 'Customer', store: 'Store', rider: 'Rider', admin: 'Xaritoo support' };
const time = (d: string) => new Date(d).toLocaleString('en-GB', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short', timeZone: 'Asia/Kathmandu' });

/** Messages on one order between the customer, the store and the rider. Updates live. */
export default function OrderChat({ orderId, title = 'Chat about this order', hint, closed = false }: { orderId: number; title?: string; hint?: string; closed?: boolean }) {
  const [list, setList] = useState<Msg[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    const load = () => api<Msg[]>(`/orders/${orderId}/messages`).then((m) => live && setList(m)).catch((e: Error) => live && setErr(e.message));
    load();
    const t = getTokens();
    if (!t) return () => { live = false; };
    const s = io(apiBase(), { auth: { token: t.accessToken }, transports: ['websocket', 'polling'] });
    s.on('connect', () => s.emit('order.watch', orderId));
    s.on('order.message', (e: { orderId: number }) => { if (e.orderId === orderId) load(); });
    return () => { live = false; s.disconnect(); };
  }, [orderId]);

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [list?.length]);

  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true); setErr(null);
    try {
      const m = await api<Msg>(`/orders/${orderId}/messages`, { body: { body } });
      setList((l) => [...(l ?? []), { ...m, mine: true }]);
      setText('');
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <section className="rounded-2xl border border-line bg-white" aria-label={title}>
      <div className="border-b border-line px-4 py-3">
        <h2 className="font-bold">{title}</h2>
        {hint && <p className="text-xs text-slate">{hint}</p>}
      </div>
      <div ref={box} className="max-h-[340px] min-h-[120px] space-y-2.5 overflow-y-auto px-4 py-3" aria-live="polite">
        {!list ? <p className="text-sm text-slate">Loading messages…</p>
          : !list.length ? <p className="py-6 text-center text-sm text-slate">No messages yet. Say hello and share any details.</p>
          : list.map((m) => (
            <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-[14px] leading-snug ${m.mine ? 'rounded-br-md bg-ink text-white' : 'rounded-bl-md bg-bg text-ink'}`}>
                {!m.mine && <div className="mb-0.5 text-[11px] font-semibold text-brand-text">{m.name ?? WHO[m.senderRole]}</div>}
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <div className={`mt-0.5 text-right text-[10px] ${m.mine ? 'text-white/60' : 'text-slate'}`}>{time(m.createdAt)}</div>
              </div>
            </div>
          ))}
      </div>
      {closed ? <p className="border-t border-line px-4 py-3 text-sm text-slate">This chat is closed.</p> : (
        <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <textarea className="input min-h-[44px] flex-1 resize-none py-2.5" rows={1} maxLength={1000} placeholder="Write a message" value={text}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} aria-label="Message" />
          <button className="btn-primary h-11 px-5" disabled={busy || !text.trim()}>Send</button>
        </form>
      )}
      {err && <div className="px-3 pb-3"><ErrorNote error={err} /></div>}
    </section>
  );
}
