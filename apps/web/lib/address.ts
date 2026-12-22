'use client';

import { useEffect, useState } from 'react';
import { CITIES, saveLocation } from './hooks';

/** Nepal's provinces and districts. `cities` are the delivery cities Xaritoo serves in that district. */
export const NEPAL: { province: string; districts: { name: string; cities: string[] }[] }[] = [
  { province: 'Koshi', districts: [
    { name: 'Morang', cities: ['Biratnagar', 'Biratchowk'] }, { name: 'Sunsari', cities: ['Itahari', 'Dharan'] }, { name: 'Jhapa', cities: ['Damak', 'Birtamod'] },
    { name: 'Bhojpur', cities: [] }, { name: 'Dhankuta', cities: [] }, { name: 'Ilam', cities: [] }, { name: 'Khotang', cities: [] },
    { name: 'Okhaldhunga', cities: [] }, { name: 'Panchthar', cities: [] }, { name: 'Sankhuwasabha', cities: [] }, { name: 'Solukhumbu', cities: [] },
    { name: 'Taplejung', cities: [] }, { name: 'Terhathum', cities: [] }, { name: 'Udayapur', cities: [] },
  ] },
  { province: 'Madhesh', districts: ['Bara', 'Dhanusha', 'Mahottari', 'Parsa', 'Rautahat', 'Saptari', 'Sarlahi', 'Siraha'].map((name) => ({ name, cities: [] })) },
  { province: 'Bagmati', districts: [
    { name: 'Kathmandu', cities: ['Kathmandu'] }, { name: 'Lalitpur', cities: ['Lalitpur'] }, { name: 'Bhaktapur', cities: ['Bhaktapur'] },
    ...['Chitwan', 'Dhading', 'Dolakha', 'Kavrepalanchok', 'Makwanpur', 'Nuwakot', 'Ramechhap', 'Rasuwa', 'Sindhuli', 'Sindhupalchok'].map((name) => ({ name, cities: [] })),
  ] },
  { province: 'Gandaki', districts: ['Baglung', 'Gorkha', 'Kaski', 'Lamjung', 'Manang', 'Mustang', 'Myagdi', 'Nawalpur', 'Parbat', 'Syangja', 'Tanahun'].map((name) => ({ name, cities: [] })) },
  { province: 'Lumbini', districts: [
    { name: 'Rupandehi', cities: ['Butwal', 'Bhairahawa'] },
    ...['Arghakhanchi', 'Banke', 'Bardiya', 'Dang', 'Eastern Rukum', 'Gulmi', 'Kapilvastu', 'Parasi', 'Palpa', 'Pyuthan', 'Rolpa'].map((name) => ({ name, cities: [] })),
  ] },
  { province: 'Karnali', districts: ['Dailekh', 'Dolpa', 'Humla', 'Jajarkot', 'Jumla', 'Kalikot', 'Mugu', 'Salyan', 'Surkhet', 'Western Rukum'].map((name) => ({ name, cities: [] })) },
  { province: 'Sudurpashchim', districts: ['Achham', 'Baitadi', 'Bajhang', 'Bajura', 'Dadeldhura', 'Darchula', 'Doti', 'Kailali', 'Kanchanpur'].map((name) => ({ name, cities: [] })) },
];

export const served = (province: string) => NEPAL.find((p) => p.province === province)?.districts.some((d) => d.cities.length) ?? false;

export type Address = {
  id: string; label: 'Home' | 'Office' | 'Other'; name: string; phone: string;
  country: 'Nepal'; province: string; district: string; city: string; area: string; house: string; landmark: string;
};

const KEY = 'xr.addresses.v1';
const read = (): Address[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };

/** One line for the rider and the store. */
export const addressLine = (a: Address) => [a.house, a.area, a.landmark && `near ${a.landmark}`, a.city, a.district !== a.city && a.district].filter(Boolean).join(', ');

/** Saved addresses (newest default first). Picking one also sets the browsing location to its city. */
export function useAddresses() {
  const [list, setList] = useState<Address[]>([]);
  useEffect(() => { setList(read()); }, []);
  const commit = (next: Address[]) => { localStorage.setItem(KEY, JSON.stringify(next)); setList(next); };
  const select = (a: Address) => {
    const c = CITIES.find((x) => x.line === a.city);
    if (c) saveLocation({ ...c, line: `${a.area}, ${a.city}` });
    commit([a, ...read().filter((x) => x.id !== a.id)]);
  };
  const remove = (id: string) => commit(read().filter((x) => x.id !== id));
  return { list, current: list[0] ?? null, select, remove };
}
