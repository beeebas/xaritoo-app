'use client';

import { useEffect, useMemo, useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi, useMe } from '@/lib/hooks';
import { dateTime } from '@/lib/format';

type Prospect = {
  id: number; company: string; sector: string | null; contactName: string | null; email: string | null; phone: string | null; website: string | null;
  placement: string | null; priority: string; status: string; nextStep: string | null; nextDate: string | null; notes: string | null;
  lastContact: { at: string; channel: string } | null;
};
type Tpl = { id: number; name: string; channel: 'email' | 'whatsapp'; subject: string | null; body: string };
type Log = { id: number; channel: string; subject: string | null; body: string | null; result: string; error: string | null; createdAt: string };
type Config = { emailReady: boolean; from: string; sentToday: number; dailyLimit: number };

const STATUS: Record<string, { label: string; cls: string }> = {
  new: { label: 'New', cls: 'bg-brand-soft text-brand-text' },
  contacted: { label: 'Contacted', cls: 'bg-[#E4ECF7] text-[#284A7A]' },
  replied: { label: 'Replied', cls: 'bg-[#ECE6F6] text-[#553B86]' },
  meeting: { label: 'Meeting', cls: 'bg-[#F3ECDD] text-[#7A5A1E]' },
  won: { label: 'Won', cls: 'bg-[#E7F6EC] text-success' },
  lost: { label: 'Lost', cls: 'bg-bg text-slate' },
  do_not_contact: { label: 'Do not contact', cls: 'bg-[#FDECEE] text-crimson' },
};
const VIEWS: [string, string][] = [['due', 'Due today'], ['open', 'Open'], ['new', 'New'], ['contacted', 'Contacted'], ['replied', 'Replied'], ['meeting', 'Meeting'], ['won', 'Won'], ['all', 'All']];
const CHANNEL: Record<string, string> = { email: 'Email', whatsapp: 'WhatsApp', call: 'Call', note: 'Note' };
const today = () => new Date().toISOString().slice(0, 10);
const waNumber = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.startsWith('977') ? d : `977${d.replace(/^0+/, '')}`; };
const fill = (text: string, p: Prospect, sender: string) => text
  .replaceAll('{contact}', p.contactName?.split(' ')[0] || 'there').replaceAll('{company}', p.company)
  .replaceAll('{placement}', (p.placement ?? 'sponsored placement').toLowerCase()).replaceAll('{sender}', sender);

function Editor({ p, reload }: { p: Prospect; reload: () => void }) {
  const [f, setF] = useState(p);
  useEffect(() => setF(p), [p]);
  const a = useAction();
  const set = (k: keyof Prospect) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = () => a.run(async () => {
    const { id: _i, lastContact: _l, ...rest } = f;
    const body = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v === '' ? (k === 'nextDate' ? null : undefined) : v]).filter(([, v]) => v !== undefined));
    await api(`/admin/outreach/${p.id}`, { method: 'PATCH', body }); reload();
  }, 'Saved');
  const input = (k: keyof Prospect, label: string, type = 'text') => (
    <label className="block text-sm"><span className="mb-1 block font-semibold">{label}</span><input className="input py-2" type={type} value={(f[k] as string) ?? ''} onChange={set(k)} /></label>
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {input('contactName', 'Contact person')}{input('email', 'Email', 'email')}{input('phone', 'Phone')}{input('website', 'Website')}
        {input('placement', 'Placement')}{input('sector', 'Sector')}
        <label className="block text-sm"><span className="mb-1 block font-semibold">Priority</span><select className="input py-2" value={f.priority} onChange={set('priority')}>{['High', 'Medium', 'Low'].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="block text-sm"><span className="mb-1 block font-semibold">Status</span><select className="input py-2" value={f.status} onChange={set('status')}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        {input('nextStep', 'Next step')}{input('nextDate', 'Next step date', 'date')}
      </div>
      <label className="block text-sm"><span className="mb-1 block font-semibold">Notes</span><textarea className="input" rows={2} value={f.notes ?? ''} onChange={set('notes')} /></label>
      <button className="btn-primary" disabled={a.busy} onClick={save}>Save details</button>
      <ErrorNote error={a.error} />
    </div>
  );
}

function Compose({ p, tpls, cfg, sender, done }: { p: Prospect; tpls: Tpl[]; cfg: Config | null; sender: string; done: () => void }) {
  const [channel, setChannel] = useState<'email' | 'whatsapp'>(p.email ? 'email' : 'whatsapp');
  const options = tpls.filter((t) => t.channel === channel);
  const [tplId, setTplId] = useState<number | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [opened, setOpened] = useState(false);
  const a = useAction();
  useEffect(() => { const t = options[0]; setTplId(t?.id ?? null); setSubject(t ? fill(t.subject ?? '', p, sender) : ''); setBody(t ? fill(t.body, p, sender) : ''); setConfirm(false); setOpened(false); }, [channel, p.id, tpls.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (id: number) => { const t = tpls.find((x) => x.id === id); if (!t) return; setTplId(id); setSubject(fill(t.subject ?? '', p, sender)); setBody(fill(t.body, p, sender)); setConfirm(false); };
  const blocked = p.status === 'do_not_contact';
  const canSend = cfg?.emailReady && p.email && !blocked && subject.trim() && body.trim().length >= 10;
  const send = () => a.run(async () => { await api(`/admin/outreach/${p.id}/email`, { body: { subject, body } }); setConfirm(false); done(); }, `Email sent to ${p.email}`);
  const logged = (ch: string) => a.run(async () => { await api(`/admin/outreach/${p.id}/log`, { body: { channel: ch, body: ch === 'email' ? `${subject}\n\n${body}` : body } }); setOpened(false); done(); }, 'Logged');

  if (blocked) return <p className="rounded-xl bg-[#FDECEE] p-3 text-sm text-crimson">{p.company} asked not to be contacted. Change the status only if they ask to hear from you again.</p>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Channel">
        {(['email', 'whatsapp'] as const).map((c) => <button key={c} aria-pressed={channel === c} onClick={() => setChannel(c)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${channel === c ? 'bg-ink text-white' : 'bg-bg'}`}>{CHANNEL[c]}</button>)}
        {options.length > 0 && <select className="input w-auto py-1.5 text-sm" value={tplId ?? ''} onChange={(e) => pick(Number(e.target.value))} aria-label="Template">{options.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}
      </div>
      {channel === 'email' && <input className="input py-2" placeholder="Subject" value={subject} onChange={(e) => { setSubject(e.target.value); setConfirm(false); }} aria-label="Subject" />}
      <textarea className="input" rows={channel === 'email' ? 9 : 4} value={body} onChange={(e) => { setBody(e.target.value); setConfirm(false); }} aria-label="Message" />
      <p className="text-xs text-slate">Words in [brackets] still need your details before you send.{channel === 'email' ? ' A line letting them opt out is added at the end.' : ''}</p>
      {channel === 'email' ? (
        <div className="flex flex-wrap items-center gap-2">
          {!confirm
            ? <button className="btn-primary" disabled={!canSend || a.busy || /\[[a-z ]+\]/i.test(body)} onClick={() => setConfirm(true)}>Send email</button>
            : <><button className="btn-primary bg-ink text-white" disabled={a.busy} onClick={send}>Yes, send to {p.email}</button><button className="btn-ghost" onClick={() => setConfirm(false)}>Not yet</button></>}
          {p.email && <a className="btn-ghost" href={`mailto:${p.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} onClick={() => setOpened(true)}>Open in my mail app</a>}
          {opened && <button className="btn-ghost" onClick={() => logged('email')}>I sent it, log it</button>}
          {!p.email && <span className="text-sm text-slate">Add their email above to send.</span>}
          {p.email && !cfg?.emailReady && <span className="text-sm text-slate">Sending from Xaritoo is off until SMTP is set up; use your mail app.</span>}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {p.phone ? <a className="btn-primary" target="_blank" rel="noreferrer" href={`https://wa.me/${waNumber(p.phone)}?text=${encodeURIComponent(body)}`} onClick={() => setOpened(true)}>Open WhatsApp</a> : <span className="text-sm text-slate">Add their phone number above.</span>}
          {p.phone && <a className="btn-ghost" href={`tel:${p.phone}`}>Call {p.phone}</a>}
          {opened && <button className="btn-ghost" onClick={() => logged('whatsapp')}>I sent it, log it</button>}
          <button className="btn-ghost" onClick={() => logged('call')}>Log a call</button>
        </div>
      )}
      <ErrorNote error={a.error} />
    </div>
  );
}

function Detail({ p, tpls, cfg, sender, reload }: { p: Prospect; tpls: Tpl[]; cfg: Config | null; sender: string; reload: () => void }) {
  const log = useApi<Log[]>(`/admin/outreach/${p.id}/log`, [p.id]);
  return (
    <div className="space-y-5 rounded-2xl bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="text-[20px] font-bold">{p.company}</h2><p className="text-sm text-slate">{[p.sector, p.website].filter(Boolean).join(' | ')}</p></div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS[p.status]?.cls}`}>{STATUS[p.status]?.label}</span>
      </div>
      <section><h3 className="mb-2 font-bold">Write to them</h3><Compose p={p} tpls={tpls} cfg={cfg} sender={sender} done={() => { log.reload(); reload(); }} /></section>
      <section><h3 className="mb-2 font-bold">Details</h3><Editor p={p} reload={reload} /></section>
      <section>
        <h3 className="mb-2 font-bold">History</h3>
        {!log.data ? <Spinner /> : log.data.length ? (
          <ul className="space-y-2">{log.data.map((l) => (
            <li key={l.id} className="rounded-xl border border-line p-3 text-sm">
              <div className="flex justify-between gap-2"><b>{CHANNEL[l.channel] ?? l.channel}{l.result === 'failed' ? ' (failed)' : l.result === 'sent' ? ' sent' : ''}</b><span className="text-xs text-slate">{dateTime(l.createdAt)}</span></div>
              {l.subject && <div className="font-semibold">{l.subject}</div>}
              {l.body && <p className="line-clamp-3 whitespace-pre-wrap text-ink/75">{l.body}</p>}
              {l.error && <p className="text-crimson">{l.error}</p>}
            </li>))}</ul>
        ) : <p className="text-sm text-slate">Nothing yet.</p>}
      </section>
    </div>
  );
}

function Templates({ tpls, reload }: { tpls: Tpl[]; reload: () => void }) {
  const blank = { id: 0, name: '', channel: 'email' as const, subject: '', body: '' };
  const [f, setF] = useState<Tpl>(blank);
  const a = useAction();
  const save = () => a.run(async () => {
    const body = { name: f.name, channel: f.channel, subject: f.subject || undefined, body: f.body };
    await api(f.id ? `/admin/outreach/templates/${f.id}` : '/admin/outreach/templates', { method: f.id ? 'PATCH' : 'POST', body }); setF(blank); reload();
  }, 'Template saved');
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
      <ul className="space-y-2">{tpls.map((t) => (
        <li key={t.id}><button onClick={() => setF(t)} className={`w-full rounded-xl border bg-white p-3 text-left ${f.id === t.id ? 'border-brand' : 'border-line'}`}><b>{t.name}</b><div className="text-xs text-slate">{CHANNEL[t.channel]}{t.subject ? ` | ${t.subject}` : ''}</div></button></li>
      ))}</ul>
      <div className="space-y-3 rounded-2xl bg-white p-5">
        <h3 className="font-bold">{f.id ? 'Edit template' : 'New template'}</h3>
        <input className="input py-2" placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <select className="input py-2" value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value as Tpl['channel'] })}><option value="email">Email</option><option value="whatsapp">WhatsApp</option></select>
        {f.channel === 'email' && <input className="input py-2" placeholder="Subject" value={f.subject ?? ''} onChange={(e) => setF({ ...f, subject: e.target.value })} />}
        <textarea className="input" rows={9} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        <p className="text-xs text-slate">{'{contact}, {company}, {placement} and {sender} are filled in for each company.'}</p>
        <div className="flex gap-2">
          <button className="btn-primary" disabled={a.busy || !f.name || f.body.length < 5} onClick={save}>Save template</button>
          {f.id > 0 && <button className="btn-ghost" onClick={() => setF(blank)}>New</button>}
          {f.id > 0 && <button className="btn-ghost text-crimson" onClick={() => a.run(async () => { await api(`/admin/outreach/templates/${f.id}`, { method: 'DELETE' }); setF(blank); reload(); }, 'Deleted')}>Delete</button>}
        </div>
        <ErrorNote error={a.error} />
      </div>
    </div>
  );
}

export default function OutreachPage() {
  const { me } = useMe();
  const [view, setView] = useState('open');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'companies' | 'templates'>('companies');
  const list = useApi<Prospect[]>(`/admin/outreach?view=${view}${q ? `&q=${encodeURIComponent(q)}` : ''}`, [view, q]);
  const tpls = useApi<Tpl[]>('/admin/outreach/templates/all');
  const cfg = useApi<Config>('/admin/outreach/config');
  const [sel, setSel] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [newCo, setNewCo] = useState('');
  const a = useAction();
  const picked = useMemo(() => list.data?.find((p) => p.id === sel) ?? null, [list.data, sel]);
  const sender = me?.name ? `${me.name}, Xaritoo` : 'The Xaritoo team';
  const reloadAll = () => { list.reload(); cfg.reload(); };

  return (
    <>
      <PageTitle>Outreach</PageTitle>
      <div className={`mb-4 rounded-2xl p-4 text-sm ${cfg.data?.emailReady ? 'bg-[#E7F6EC] text-success' : 'bg-amber-50 text-amber-900'}`}>
        {cfg.data?.emailReady
          ? <>Emails go out from <b>{cfg.data.from}</b>. Sent in the last day: {cfg.data.sentToday} of {cfg.data.dailyLimit}. Each email is sent one at a time after you check it.</>
          : <>Sending from Xaritoo is off. To switch it on, add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM for the api service in Coolify and redeploy. Until then, use WhatsApp, calls or your own mail app; each can be logged here.</>}
      </div>
      <div className="mb-4 flex gap-2" role="tablist">
        {(['companies', 'templates'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t ? 'bg-ink text-white' : 'bg-white'}`}>{t === 'companies' ? 'Companies' : 'Message templates'}</button>)}
      </div>
      {tab === 'templates' ? (tpls.data ? <Templates tpls={tpls.data} reload={tpls.reload} /> : <Spinner />) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter">
              {VIEWS.map(([k, l]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${view === k ? 'bg-ink text-white' : 'bg-white'}`}>{l}</button>)}
            </div>
            <div className="flex gap-2">
              <input className="input flex-1 py-2" placeholder="Search companies" value={q} onChange={(e) => setQ(e.target.value)} />
              <button className="btn-ghost" onClick={() => setAdding((x) => !x)}>Add company</button>
            </div>
            {adding && (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); a.run(async () => { const r = await api<Prospect>('/admin/outreach', { body: { company: newCo } }); setNewCo(''); setAdding(false); setView('new'); list.reload(); setSel(r.id); }, 'Added'); }}>
                <input className="input flex-1 py-2" placeholder="Company name" value={newCo} onChange={(e) => setNewCo(e.target.value)} />
                <button className="btn-primary" disabled={newCo.trim().length < 2 || a.busy}>Add</button>
              </form>
            )}
            <ErrorNote error={a.error} />
            {!list.data ? <Spinner /> : list.data.length ? (
              <ul className="space-y-2">{list.data.map((p) => {
                const due = p.nextDate && p.nextDate <= today() && !['won', 'lost', 'do_not_contact'].includes(p.status);
                return (
                  <li key={p.id}><button onClick={() => setSel(p.id)} className={`w-full rounded-xl border bg-white p-3 text-left ${sel === p.id ? 'border-brand ring-2 ring-brand/20' : 'border-line hover:border-ink/30'}`}>
                    <div className="flex items-start justify-between gap-2"><b className="truncate">{p.company}</b><span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS[p.status]?.cls}`}>{STATUS[p.status]?.label}</span></div>
                    <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate">
                      <span>{p.priority}</span>{p.placement && <span>{p.placement}</span>}
                      {p.lastContact ? <span>Last: {CHANNEL[p.lastContact.channel]} {dateTime(p.lastContact.at)}</span> : <span>Not contacted</span>}
                      {due && <span className="font-semibold text-crimson">Due: {p.nextStep || 'follow up'}</span>}
                    </div>
                  </button></li>
                );
              })}</ul>
            ) : <p className="rounded-xl bg-white p-4 text-sm text-slate">{view === 'due' ? 'Nothing due today.' : 'No companies here.'}</p>}
          </div>
          <div className="lg:sticky lg:top-20 lg:self-start">
            {picked ? <Detail key={picked.id} p={picked} tpls={tpls.data ?? []} cfg={cfg.data ?? null} sender={sender} reload={reloadAll} />
              : <p className="rounded-2xl bg-white p-6 text-slate">Pick a company to write to them, update their details or see what was sent.</p>}
          </div>
        </div>
      )}
    </>
  );
}
