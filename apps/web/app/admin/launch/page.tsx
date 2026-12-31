'use client';

import Link from 'next/link';
import { ErrorNote, PageTitle, Spinner } from '@/components/ui';
import { useApi } from '@/lib/hooks';

type Check = { key: string; ok: boolean; level: 'must' | 'should'; title: string; detail: string; href?: string };

function List({ title, rows }: { title: string; rows: Check[] }) {
  if (!rows.length) return null;
  return (
    <section className="card">
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-2 divide-y divide-line">
        {rows.map((c) => (
          <li key={c.key} className="flex items-start gap-3 py-3">
            <span className={`badge mt-0.5 shrink-0 ${c.ok ? 'bg-[#e7f5ee] text-success' : c.level === 'must' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>{c.ok ? 'Done' : 'To do'}</span>
            <div className="min-w-0 flex-1"><div className="font-semibold">{c.title}</div><p className="text-sm text-slate">{c.detail}</p></div>
            {!c.ok && c.href && <Link href={c.href} className="btn-ghost shrink-0 py-1.5 text-sm">Fix</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function LaunchPage() {
  const { data, error, loading, reload } = useApi<{ ready: boolean; checks: Check[] }>('/admin/readiness');
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;
  const left = data.checks.filter((c) => c.level === 'must' && !c.ok).length;
  return (
    <>
      <PageTitle right={<button className="btn-ghost" disabled={loading} onClick={() => reload()}>Check again</button>}>Launch checklist</PageTitle>
      <p className="mb-4 text-slate">{data.ready ? 'Nothing here blocks launch.' : `${left} ${left === 1 ? 'thing' : 'things'} to fix before you advertise.`}</p>
      <div className="space-y-4">
        <List title="Before launch" rows={data.checks.filter((c) => c.level === 'must')} />
        <List title="Soon after" rows={data.checks.filter((c) => c.level === 'should')} />
      </div>
    </>
  );
}
