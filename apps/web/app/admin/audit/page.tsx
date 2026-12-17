'use client';

import { useEffect, useState } from 'react';
import { ErrorNote, PageTitle } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';

type Row = {
  id: number; action: string; path: string; status: number; fields: string[]; ip: string | null; createdAt: string;
  actorId: number | null; actorName: string | null; actorPhone: string | null;
};

const METHOD: Record<string, string> = { POST: 'Created', PUT: 'Replaced', PATCH: 'Updated', DELETE: 'Deleted' };

export default function AuditPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const load = async (before?: number) => {
    setLoading(true);
    setError(null);
    try {
      const r = await api<{ rows: Row[]; next: number | null }>(`/admin/audit-logs?limit=50${before ? `&before=${before}` : ''}`);
      setRows((cur) => (before ? [...cur, ...r.rows] : r.rows));
      setNext(r.next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const term = filter.trim().toLowerCase();
  const shown = term ? rows.filter((r) => `${r.path} ${r.actorName ?? ''} ${r.actorPhone ?? ''} ${r.action}`.toLowerCase().includes(term)) : rows;

  return (
    <>
      <PageTitle right={<button className="btn-secondary" onClick={() => load()} disabled={loading}>Refresh</button>}>Audit log</PageTitle>
      <p className="-mt-2 mb-4 max-w-2xl text-sm text-slate">
        Every change made by an admin: who did it, when, and which fields were sent. Field values are never stored, so passwords and keys stay private.
      </p>
      <div className="mb-3 max-w-sm">
        <label className="sr-only" htmlFor="audit-filter">Filter</label>
        <input id="audit-filter" className="input" placeholder="Filter by page, person or action" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>
      <ErrorNote error={error} />
      <div className="overflow-x-auto rounded-[14px] border border-line bg-white">
        <table className="tbl min-w-[760px]">
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Where</th><th>Fields</th><th>Result</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-slate">{dateTime(r.createdAt)}</td>
                <td>{r.actorName ?? 'Admin'}<div className="text-xs text-slate">{r.actorPhone}</div></td>
                <td>{METHOD[r.action] ?? r.action}</td>
                <td className="font-mono text-xs">{r.path.replace(/^\/v1/, '')}</td>
                <td className="max-w-[220px] text-xs text-slate">{r.fields.length ? r.fields.join(', ') : 'None'}</td>
                <td>
                  <span className={`badge ${r.status < 400 ? 'bg-[#e7f5ee] text-success' : 'bg-[#fdecec] text-error'}`}>
                    {r.status < 400 ? 'Done' : 'Failed'} {r.status}
                  </span>
                </td>
              </tr>
            ))}
            {!loading && !shown.length && (
              <tr><td colSpan={6} className="py-10 text-center text-slate">{term ? 'No entries match this filter.' : 'No admin changes recorded yet.'}</td></tr>
            )}
            {loading && <tr><td colSpan={6}><div className="skeleton my-2 h-6" /></td></tr>}
          </tbody>
        </table>
      </div>
      {next && !loading && <button className="btn-secondary mt-4" onClick={() => load(next)}>Load older entries</button>}
    </>
  );
}
