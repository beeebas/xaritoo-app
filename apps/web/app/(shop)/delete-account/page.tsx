import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage, { H } from '@/components/InfoPage';

export const metadata: Metadata = {
  title: 'Delete your Xaritoo account',
  description: 'How to delete your Xaritoo account and what happens to your information.',
  alternates: { canonical: '/delete-account' },
};

export default function DeleteAccount() {
  return (
    <InfoPage title="Delete your account" intro="You can delete your Xaritoo account yourself, in the app or on this website.">
      <H>How to do it</H>
      <ol>
        <li><Link href="/login?next=/account">Log in</Link> and open Account.</li>
        <li>Open Delete account at the bottom of the page.</li>
        <li>Type DELETE and confirm.</li>
      </ol>
      <p>Finish or cancel any order in progress first, and use up your wallet balance. If you own a store or ride with us, or you cannot log in, <Link href="/contact">contact us</Link> and we will close the account for you.</p>
      <H>What is deleted</H>
      <p>Your name, email, mobile number, password, Google link, saved addresses and saved items are erased straight away.</p>
      <H>What we keep</H>
      <p>Records of past orders and payments stay, including the delivery details given with each order, because we need them for accounts, tax and disputes. They are no longer linked to your name or login.</p>
    </InfoPage>
  );
}
