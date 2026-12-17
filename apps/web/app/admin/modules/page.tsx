'use client';

import { useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';

type Mod = { id: number; slug: string; name: string; kind: string; defaultCommissionBp: number; active: boolean; sortOrder: number };

export default function ModulesPage() {
  const { data, reload, error } = useApi<Mod[]>('/admin/modules');
  const [edit, setEdit] = useState<Record<number, Partial<{ name: string; pct: string; sortOrder: string }>>>({});
  const a = useAction();
  if (!data) return error ? <ErrorNote error={error} /> : <Spinner />;

  const save = (m: Mod, patch: Record<string, unknown>) =>
    a.run(async () => {
      await api(`/admin/modules/${m.id}`, { method: 'PATCH', body: patch });
      setEdit({ ...edit, [m.id]: {} });
      reload();
    });

  return (
    <>
      <PageTitle>Services</PageTitle>
      <p className="mb-4 text-sm text-stone-600">Turn a service on here, then switch it on for each city in Cities and zones. Commission is the default; you can set a different rate per store.</p>
      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead><tr><th>Service</th><th>Type</th><th>Default commission %</th><th>Order on home</th><th>On</th><th /></tr></thead>
          <tbody>
            {data.map((m) => {
              const e = edit[m.id] ?? {};
              return (
                <tr key={m.id}>
                  <td><input className="input" value={e.name ?? m.name} onChange={(ev) => setEdit({ ...edit, [m.id]: { ...e, name: ev.target.value } })} /></td>
                  <td className="text-stone-500">{m.kind}</td>
                  <td><input className="input w-24" value={e.pct ?? String(m.defaultCommissionBp / 100)} onChange={(ev) => setEdit({ ...edit, [m.id]: { ...e, pct: ev.target.value } })} /></td>
                  <td><input className="input w-20" value={e.sortOrder ?? String(m.sortOrder)} onChange={(ev) => setEdit({ ...edit, [m.id]: { ...e, sortOrder: ev.target.value } })} /></td>
                  <td><input type="checkbox" checked={m.active} onChange={(ev) => save(m, { active: ev.target.checked })} /></td>
                  <td>
                    {Object.keys(e).length > 0 && (
                      <button className="btn-primary" disabled={a.busy} onClick={() => save(m, {
                        ...(e.name !== undefined ? { name: e.name } : {}),
                        ...(e.pct !== undefined ? { defaultCommissionBp: Math.round(Number(e.pct) * 100) } : {}),
                        ...(e.sortOrder !== undefined ? { sortOrder: Number(e.sortOrder) } : {}),
                      })}>Save</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ErrorNote error={a.error} />
      <p className="mt-4 text-xs text-stone-500">Rides, maids, tutors, home services, events and hotels arrive as new services in later phases.</p>
    </>
  );
}
