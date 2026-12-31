import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage, { H } from '@/components/InfoPage';

export const metadata: Metadata = {
  title: 'Privacy policy | Xaritoo',
  description: 'What information Xaritoo collects, why, who it is shared with and how to ask us to delete it.',
  alternates: { canonical: '/privacy' },
};

export default function Privacy() {
  return (
    <InfoPage title="Privacy policy" updated="1 January 2027">
      <H>What we collect</H>
      <ul>
        <li>Your name and your email or mobile number, to create your account and send order updates.</li>
        <li>Delivery addresses you save. These stay on your device and are sent with each order you place.</li>
        <li>Your orders, payments and wallet history.</li>
        <li>For riders: vehicle and licence details, and location while online so we can offer nearby deliveries and show customers where their order is.</li>
      </ul>
      <H>How we use it</H>
      <p>To take and deliver your orders, process payments and refunds, prevent fraud, answer support requests and improve Xaritoo.</p>
      <H>Who we share it with</H>
      <ul>
        <li>The store you order from and the rider who delivers it see your name, phone and delivery address for that order.</li>
        <li>eSewa and Khalti process online payments. We never see or store your wallet PIN.</li>
        <li>We don&apos;t sell your information.</li>
      </ul>
      <H>Keeping it safe</H>
      <p>Data is stored on our own servers and only staff who need it can see it. Admin actions are logged.</p>
      <H>Your choices</H>
      <p>You can remove saved addresses from checkout at any time. To get a copy of your data <Link href="/contact">contact us</Link> from your registered number or email. You can <Link href="/delete-account">delete your account</Link> yourself at any time.</p>
    </InfoPage>
  );
}
