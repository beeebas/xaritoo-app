'use client';

import { useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, money } from '@/lib/format';

type User = { id: number; phone: string | null; email: string | null; name: string | null; role: string; walletBalance: number; loyaltyPoints: number; blocked: boolean; createdAt: string };

export default function UsersPage() {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const users = useApi<User[]>(`/admin/users${search ? `?q=${encodeURIComponent(search)}` : ''}`, [search]);
  const a = useAction();
  const update = (u: User, body: Record<string, unknown>) => a.run(async () => { await api(`/admin/users/${u.id}`, { method: 'PATCH', body }); users.reload(); });

  return (
    <>
      <PageTitle>Users</PageTitle>
      <div className="mb-3 flex gap-2">
        <input className="input max-w-xs" placeholder="Phone or name" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setSearch(q)} />
        <button className="btn-ghost" onClick={() => setSearch(q)}>Search</button>
      </div>
      <ErrorNote error={a.error} />
      {!users.data ? <Spinner /> : (
        <div className="card overflow-x-auto p-0">
          <table className="tbl">
            <thead><tr><th>User</th><th>Role</th><th>Wallet</th><th>Points</th><th>Joined</th><th>Blocked</th></tr></thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.name ?? '—'}</b><div className="text-xs text-stone-500">{[u.phone, u.email].filter(Boolean).join(', ') || 'No contact'}</div></td>
                  <td>
                    <select className="input w-32" value={u.role} onChange={(e) => {
                      if (e.target.value !== 'admin' || confirm(`Make ${u.name ?? u.email ?? u.phone} a super admin with full access?`)) update(u, { role: e.target.value });
                    }}>
                      {['customer', 'vendor', 'rider', 'admin'].map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </td>
                  <td>{money(u.walletBalance)}</td>
                  <td>{u.loyaltyPoints}</td>
                  <td>{dateTime(u.createdAt)}</td>
                  <td><input type="checkbox" checked={u.blocked} onChange={(e) => update(u, { blocked: e.target.checked })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
