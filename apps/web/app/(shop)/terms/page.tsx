import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage, { H } from '@/components/InfoPage';

export const metadata: Metadata = {
  title: 'Terms of use | Xaritoo',
  description: 'The terms for ordering, paying, selling and riding on Xaritoo.',
  alternates: { canonical: '/terms' },
};

export default function Terms() {
  return (
    <InfoPage title="Terms of use" updated="22 December 2026" intro="These terms apply when you use xaritoo.com or the Xaritoo apps to order, sell or deliver.">
      <H>Your account</H>
      <p>You sign in with your mobile number and a one-time code. Keep your phone secure: anyone with your code can use your account. Give correct details so stores and riders can reach you.</p>
      <H>Orders</H>
      <ul>
        <li>Each order is a purchase from the store that sells the item. Xaritoo takes the order, collects payment and arranges delivery.</li>
        <li>Prices are set by stores, include VAT and are shown in Nepali rupees. The delivery fee and total are shown before you place the order.</li>
        <li>A store may reject an order, for example when an item has sold out. You are not charged for rejected orders.</li>
      </ul>
      <H>Payment</H>
      <p>You can pay with eSewa, Khalti, your Xaritoo wallet or cash on delivery where offered. Wallet balance can only be spent on Xaritoo and can&apos;t be transferred.</p>
      <H>Delivery</H>
      <p>Delivery times are estimates. The rider hands over your order when you give the 4-digit delivery code from your order page, so only share it once you have the order.</p>
      <H>Cancellations and refunds</H>
      <p>See <Link href="/returns">Cancellations, returns and refunds</Link>.</p>
      <H>Stores and riders</H>
      <p>Stores are responsible for the items they sell, their descriptions and their prices. Riders are independent partners who choose when they work. Both must follow the partner terms they accept when they apply.</p>
      <H>Fair use</H>
      <p>Don&apos;t misuse Xaritoo: no fake orders, abuse of riders or store staff, or attempts to get around payments or coupons. We may suspend accounts that do.</p>
      <H>Changes and contact</H>
      <p>We may update these terms and will show the date of the latest version here. Questions? <Link href="/contact">Contact us</Link>.</p>
    </InfoPage>
  );
}
