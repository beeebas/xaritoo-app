'use client';

import { useEffect, useState } from 'react';
import { ErrorNote, Field, PageTitle, Saved, Spinner, useAction } from '@/components/ui';
import { api, uploadImage } from '@/lib/api';
import { useApi } from '@/lib/hooks';

type S = {
  business: { name: string; logoUrl: string; supportPhone: string; supportEmail: string; address: string; primaryColor: string };
  payments: {
    cod: { enabled: boolean }; wallet: { enabled: boolean };
    esewa: { enabled: boolean; live: boolean; productCode: string; secret: string };
    khalti: { enabled: boolean; live: boolean; secretKey: string };
  };
  sms: { provider: 'sparrow' | 'log'; token: string; from: string };
  app: { otpDevEcho: boolean; storeAcceptTimeoutMin: number; referralBonus: number };
};

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />
      {label}
    </label>
  );
}

function SampleCatalog() {
  const [st, setSt] = useState<{ stores: number; items: number } | null>(null);
  const a = useAction();
  const refresh = () => api<{ stores: number; items: number }>('/admin/sample-catalog').then(setSt).catch(() => undefined);
  useEffect(() => { refresh(); }, []);
  const on = !!st && st.stores > 0;
  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-semibold">Sample catalog</h2>
          <p className="mt-1 text-sm text-slate">
            Fills every city with example restaurants, marts and shops so the website looks complete before real businesses join.
            Sample stores show a Sample label and refuse orders. Remove them when your own stores are live.
          </p>
        </div>
        <span className={`badge ${on ? 'bg-[#e7f5ee] text-success' : 'bg-bg text-slate'}`}>
          {st === null ? 'Checking' : on ? `On: ${st.stores} stores, ${st.items} items` : 'Off'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {on ? (
          <button className="btn-danger" disabled={a.busy} onClick={() => {
            if (!window.confirm('Remove every sample store and its menu? Real stores are not affected.')) return;
            a.run(async () => { await api('/admin/sample-catalog', { method: 'DELETE' }); await refresh(); }, 'Sample catalog removed');
          }}>Remove sample catalog</button>
        ) : (
          <button className="btn-primary" disabled={a.busy || st === null} onClick={() =>
            a.run(async () => { await api('/admin/sample-catalog', { method: 'POST' }); await refresh(); }, 'Sample catalog added')
          }>Add sample catalog</button>
        )}
        <Saved text={a.done} />
      </div>
      <ErrorNote error={a.error} />
    </section>
  );
}

export default function SettingsPage() {
  const { data, error } = useApi<S>('/admin/settings');
  const [s, setS] = useState<S | null>(null);
  useEffect(() => { if (data) setS(data); }, [data]);
  const biz = useAction(), pay = useAction(), sms = useAction(), app = useAction();

  if (error) return <ErrorNote error={error} />;
  if (!s) return <Spinner />;

  const set = <K extends keyof S>(k: K, v: S[K]) => setS({ ...s, [k]: v });
  const save = (group: keyof S, a: ReturnType<typeof useAction>) =>
    a.run(async () => {
      const r = await api(`/admin/settings/${group}`, { method: 'PUT', body: s[group] });
      setS({ ...s, [group]: r });
    }, 'Saved');

  const b = s.business, p = s.payments;

  return (
    <>
      <PageTitle>Settings</PageTitle>
      <div className="space-y-6">
        <SampleCatalog />
        <section className="card space-y-3">
          <h2 className="font-semibold">Business</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="App name"><input className="input" value={b.name} onChange={(e) => set('business', { ...b, name: e.target.value })} /></Field>
            <Field label="Brand colour"><input type="color" className="h-10 w-20" value={b.primaryColor} onChange={(e) => set('business', { ...b, primaryColor: e.target.value })} /></Field>
            <Field label="Support phone"><input className="input" value={b.supportPhone} onChange={(e) => set('business', { ...b, supportPhone: e.target.value })} /></Field>
            <Field label="Support email"><input className="input" value={b.supportEmail} onChange={(e) => set('business', { ...b, supportEmail: e.target.value })} /></Field>
            <Field label="Office address"><input className="input" value={b.address} onChange={(e) => set('business', { ...b, address: e.target.value })} /></Field>
            <Field label="Logo">
              <div className="flex items-center gap-3">
                {b.logoUrl && <img src={b.logoUrl} alt="" className="h-10 w-10 rounded" />}
                <input type="file" accept="image/*" onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) await biz.run(async () => set('business', { ...b, logoUrl: await uploadImage(f) }));
                }} />
              </div>
            </Field>
          </div>
          <div className="flex items-center gap-3"><button className="btn-primary" disabled={biz.busy} onClick={() => save('business', biz)}>Save business</button><Saved text={biz.done} /></div>
          <ErrorNote error={biz.error} />
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold">Payment methods</h2>
          <div className="flex flex-wrap gap-6">
            <Toggle label="Cash on delivery" checked={p.cod.enabled} onChange={(v) => set('payments', { ...p, cod: { enabled: v } })} />
            <Toggle label="Wallet" checked={p.wallet.enabled} onChange={(v) => set('payments', { ...p, wallet: { enabled: v } })} />
          </div>
          <div className="rounded-lg border border-stone-200 p-3 space-y-3">
            <div className="flex flex-wrap items-center gap-6">
              <b>eSewa</b>
              <Toggle label="Enabled" checked={p.esewa.enabled} onChange={(v) => set('payments', { ...p, esewa: { ...p.esewa, enabled: v } })} />
              <Toggle label="Live mode (off = test)" checked={p.esewa.live} onChange={(v) => set('payments', { ...p, esewa: { ...p.esewa, live: v } })} />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Merchant (product) code"><input className="input" value={p.esewa.productCode} onChange={(e) => set('payments', { ...p, esewa: { ...p.esewa, productCode: e.target.value } })} /></Field>
              <Field label="Secret key" hint="Shown masked. Type a new key to replace it."><input className="input" value={p.esewa.secret} onChange={(e) => set('payments', { ...p, esewa: { ...p.esewa, secret: e.target.value } })} /></Field>
            </div>
          </div>
          <div className="rounded-lg border border-stone-200 p-3 space-y-3">
            <div className="flex flex-wrap items-center gap-6">
              <b>Khalti</b>
              <Toggle label="Enabled" checked={p.khalti.enabled} onChange={(v) => set('payments', { ...p, khalti: { ...p.khalti, enabled: v } })} />
              <Toggle label="Live mode (off = test)" checked={p.khalti.live} onChange={(v) => set('payments', { ...p, khalti: { ...p.khalti, live: v } })} />
            </div>
            <Field label="Live or test secret key" hint="From your Khalti merchant dashboard."><input className="input" value={p.khalti.secretKey} onChange={(e) => set('payments', { ...p, khalti: { ...p.khalti, secretKey: e.target.value } })} /></Field>
          </div>
          <div className="flex items-center gap-3"><button className="btn-primary" disabled={pay.busy} onClick={() => save('payments', pay)}>Save payments</button><Saved text={pay.done} /></div>
          <ErrorNote error={pay.error} />
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">SMS for login codes</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Provider">
              <select className="input" value={s.sms.provider} onChange={(e) => set('sms', { ...s.sms, provider: e.target.value as 'sparrow' | 'log' })}>
                <option value="sparrow">Sparrow SMS</option>
                <option value="log">None (codes only in server log)</option>
              </select>
            </Field>
            <Field label="Sparrow token"><input className="input" value={s.sms.token} onChange={(e) => set('sms', { ...s.sms, token: e.target.value })} /></Field>
            <Field label="Sender ID"><input className="input" value={s.sms.from} onChange={(e) => set('sms', { ...s.sms, from: e.target.value })} /></Field>
          </div>
          <div className="flex items-center gap-3"><button className="btn-primary" disabled={sms.busy} onClick={() => save('sms', sms)}>Save SMS</button><Saved text={sms.done} /></div>
          <ErrorNote error={sms.error} />
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">App rules</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Minutes a store has to accept an order" hint="After this the order is rejected and refunded automatically.">
              <input className="input" type="number" min={2} value={s.app.storeAcceptTimeoutMin} onChange={(e) => set('app', { ...s.app, storeAcceptTimeoutMin: Number(e.target.value) })} />
            </Field>
            <div className="pt-5">
              <Toggle label="Test mode: show login codes on screen (turn OFF before launch)" checked={s.app.otpDevEcho} onChange={(v) => set('app', { ...s.app, otpDevEcho: v })} />
            </div>
          </div>
          <div className="flex items-center gap-3"><button className="btn-primary" disabled={app.busy} onClick={() => save('app', app)}>Save rules</button><Saved text={app.done} /></div>
          <ErrorNote error={app.error} />
        </section>
      </div>
    </>
  );
}
