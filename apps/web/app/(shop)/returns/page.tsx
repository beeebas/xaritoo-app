import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage, { H } from '@/components/InfoPage';

export const metadata: Metadata = {
  title: 'Cancellations, returns and refunds | Xaritoo',
  description: 'When you can cancel an order on Xaritoo, how refunds reach your wallet, and how to report a wrong, damaged or missing item.',
  alternates: { canonical: '/returns' },
};

export default function Returns() {
  return (
    <InfoPage title="Cancellations, returns and refunds" updated="22 December 2026">
      <H>Cancelling an order</H>
      <p>You can cancel from <Link href="/orders">My orders</Link> until the store accepts it. Once the store starts preparing or packing your order, contact support and we will check what can be done.</p>
      <H>When the store can&apos;t fulfil your order</H>
      <p>If the store rejects your order or doesn&apos;t accept it in time, it is cancelled automatically. If you had already paid, the full amount goes back to your Xaritoo wallet at once.</p>
      <H>Refunds</H>
      <ul>
        <li>Refunds for cancelled or rejected paid orders go to your Xaritoo wallet straight away, and you can spend them on any order.</li>
        <li>If you would like a refund to eSewa or Khalti instead, contact support with your order code.</li>
        <li>Cash on delivery orders are not charged until delivery, so nothing needs refunding if they are cancelled.</li>
      </ul>
      <H>Wrong, damaged or missing items</H>
      <p>Check your order when the rider hands it over. If something is wrong, damaged or missing, contact support within 24 hours with your order code and a photo. We will arrange a replacement or a refund to your wallet.</p>
      <H>Food and fresh groceries</H>
      <p>Cooked food and fresh produce can&apos;t be returned once delivered, but we will make it right if an item was wrong, spoiled or missing.</p>
      <H>Clothes, shoes and gadgets</H>
      <p>Each shop sets its own exchange and warranty terms, shown on the product page where they apply. Unused items in their original packaging are the easiest to exchange.</p>
    </InfoPage>
  );
}
