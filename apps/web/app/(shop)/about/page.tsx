import type { Metadata } from 'next';
import Link from 'next/link';
import InfoPage, { H } from '@/components/InfoPage';

export const metadata: Metadata = {
  title: 'About Xaritoo | Local delivery app made in Nepal',
  description: 'Xaritoo brings food, groceries, shopping and parcels from shops in your own city to your door, with local riders and eSewa, Khalti or cash payment.',
  alternates: { canonical: '/about' },
};

export default function About() {
  return (
    <InfoPage title="About Xaritoo" intro="Xaritoo (सबै कुरा, एउटै ठाउँमा) is one app for the things you need every day: food, groceries, shopping and parcels, from businesses in your own city.">
      <H>What we do</H>
      <p>Restaurants, marts and shops list their menus and products on Xaritoo. You order in a few taps, a rider who lives in your city picks it up, and you follow them on the map until they reach your door.</p>
      <ul>
        <li>Food from local restaurants and cafés</li>
        <li>Groceries and daily needs from neighbourhood marts</li>
        <li>Clothes, gadgets, beauty and gifts from city shops</li>
        <li>Parcel delivery across town with a code at pickup and drop-off</li>
      </ul>
      <H>Where we deliver</H>
      <p>Kathmandu, Lalitpur, Bhaktapur, Biratnagar, Itahari, Dharan, Damak, Birtamod, Butwal and Bhairahawa, across Bagmati, Koshi and Lumbini provinces. More cities are being added.</p>
      <H>Coming next</H>
      <p>Pharmacy delivery, home services such as electricians, cleaners and tutors, and wholesale buying for businesses.</p>
      <H>Work with us</H>
      <p>Run a business? <Link href="/vendor">Sell on Xaritoo</Link>. Have a bike or scooter? <Link href="/rider">Ride and earn</Link>.</p>
    </InfoPage>
  );
}
