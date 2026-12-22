import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage from '@/components/InfoPage';

export const metadata: Metadata = {
  title: 'Help and FAQ | Xaritoo',
  description: 'Answers about ordering, delivery areas, payment with eSewa, Khalti and cash, cancelling, refunds to your wallet and selling or riding with Xaritoo.',
  alternates: { canonical: '/help' },
};

const FAQ: { q: string; a: string }[] = [
  { q: 'Which cities does Xaritoo deliver to?', a: 'Kathmandu, Lalitpur, Bhaktapur, Biratnagar, Itahari, Dharan, Damak, Birtamod, Butwal and Bhairahawa. Add your address at checkout and we show the stores that deliver there.' },
  { q: 'How do I pay?', a: 'Pay with eSewa, Khalti, your Xaritoo wallet or cash on delivery. The methods available at checkout depend on your order and area.' },
  { q: 'How much is delivery?', a: 'The delivery fee depends on the distance from the store to your address. You see the exact fee at checkout before you place the order.' },
  { q: 'How do I track my order?', a: 'Open My orders. Once a rider picks up your order you can follow them on the map until they reach you.' },
  { q: 'What is the 4-digit delivery code?', a: 'Each order has a code shown in your order page. Give it to the rider only when you have your order in hand. This stops orders being handed to the wrong person.' },
  { q: 'Can I cancel an order?', a: 'You can cancel from My orders until the store accepts it. After that, contact support and we will help.' },
  { q: 'How do refunds work?', a: 'If a paid order is cancelled or rejected by the store, the full amount goes back to your Xaritoo wallet straight away. You can use it on your next order.' },
  { q: 'Can I order from two stores at once?', a: 'Each order comes from one store so one rider can bring it quickly. Place a second order for another store.' },
  { q: 'I want to sell on Xaritoo. What do I need?', a: 'Your business name, address and phone number. Apply on the Sell on Xaritoo page. After approval you add your menu or products and start taking orders.' },
  { q: 'How do I become a rider?', a: 'Apply on the Become a rider page with your vehicle and licence details. After approval you go online whenever you want and take deliveries near you.' },
];

export default function Help() {
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  return (
    <InfoPage title="Help and questions" intro="Quick answers about ordering, paying and delivery. Can't find yours? Contact us.">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="divide-y divide-line rounded-xl border border-line">
        {FAQ.map((f) => (
          <details key={f.q} className="group p-4 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold">
              {f.q}
              <span className="text-xl text-slate transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2">{f.a}</p>
          </details>
        ))}
      </div>
      <p>Still need help? <Link href="/contact">Contact support</Link>.</p>
    </InfoPage>
  );
}
