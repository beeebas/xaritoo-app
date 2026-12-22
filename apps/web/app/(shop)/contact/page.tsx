import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage, { H } from '@/components/InfoPage';
import { serverApi } from '@/lib/server';

export const metadata: Metadata = {
  title: 'Contact Xaritoo support',
  description: 'Get help with an order, a payment or your account, or talk to us about selling or riding with Xaritoo.',
  alternates: { canonical: '/contact' },
};

type Biz = { business: { name: string; supportPhone: string; supportEmail: string; address: string } };

export default async function Contact() {
  const b = (await serverApi<Biz>('/settings/public'))?.business;
  return (
    <InfoPage title="Contact us" intro="For help with an order, open it in My orders first: the order code helps us find it quickly.">
      <div className="grid gap-3 sm:grid-cols-2">
        {b?.supportPhone && <a href={`tel:${b.supportPhone}`} className="rounded-xl border border-line p-4 no-underline hover:border-brand"><div className="text-sm text-slate">Call or WhatsApp</div><div className="text-lg font-bold text-ink">{b.supportPhone}</div></a>}
        {b?.supportEmail && <a href={`mailto:${b.supportEmail}`} className="rounded-xl border border-line p-4 no-underline hover:border-brand"><div className="text-sm text-slate">Email</div><div className="text-lg font-bold text-ink">{b.supportEmail}</div></a>}
        {b?.address && <div className="rounded-xl border border-line p-4"><div className="text-sm text-slate">Office</div><div className="text-lg font-bold">{b.address}</div></div>}
      </div>
      <H>Before you contact us</H>
      <ul>
        <li>Where is my order? Open <Link href="/orders">My orders</Link> to see its status and the rider on the map.</li>
        <li>Refunds for cancelled paid orders go to your <Link href="/wallet">wallet</Link> straight away.</li>
        <li>Common questions are answered in <Link href="/help">Help</Link>.</li>
      </ul>
      <H>Businesses and riders</H>
      <p>Apply to <Link href="/vendor">sell on Xaritoo</Link> or <Link href="/rider">become a rider</Link>. We review every application and reply by phone.</p>
    </InfoPage>
  );
}
