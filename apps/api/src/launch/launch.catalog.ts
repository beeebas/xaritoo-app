import type { ItemDetails } from '../db/schema';

/**
 * Real stores for launch, owned by the business account below. One copy of each store is made in
 * every active city. Prices are in rupees and are the printed MRP (what the brand or its official
 * Nepal seller lists); the store owner can change any of it in the seller dashboard.
 *
 * Sources, December 2026:
 * - Tophimal: tophimal.com.np/shop (one price per product).
 * - Mamaearth: Nepal MRP is the Indian MRP x 1.6, as Nepali sellers print it (e.g. 100 ml face wash
 *   ₹285 -> Rs 456 on Daraz). Ultra Light Sunscreen 80 ml is Rs 799 on Daraz Nepal.
 * - Fairy Skin: Rs 1,550 MRP from Fairy Skin Nepal's official Daraz store.
 * - Services: rates given by the business owner.
 */
export const LAUNCH_OWNER_EMAIL = (process.env.LAUNCH_OWNER_EMAIL ?? 'tophimalnp@gmail.com').toLowerCase();
export const LAUNCH_VERSION = 'v1';

type Item = { name: string; description: string; price: number; image?: string; details?: ItemDetails };
/**
 * owner 'brand': the launch owner's account (tophimalnp@gmail.com), one copy per city.
 * owner 'admin': a local business that agreed to be listed; Xaritoo runs the listing and passes
 * orders on by phone, so it stays with the platform admin and sits only in its own city.
 */
export type LaunchStore = {
  key: string; name: string; module: string; prepMinutes: number; menu: { category: string; items: Item[] }[];
  owner?: 'brand' | 'admin'; city?: string; address?: string; phone?: string; lat?: number; lng?: number;
};
const photo = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=75`;
/** Price 0 means the business confirms the price in the order chat before it sends anything. */
const inChat = 'The shop confirms the price in the order chat before sending. Pay only once you agree.';

const tophimal = (unit: string, highlights: string[]): ItemDetails => ({ brand: 'Tophimal', unit, origin: 'Tophimal Professional', highlights });
const mamaearth = (unit: string, highlights: string[]): ItemDetails => ({ brand: 'Mamaearth', unit, highlights });

export const LAUNCH_STORES: LaunchStore[] = [
  {
    key: 'tophimal', name: 'Tophimal Nepal', module: 'ecommerce', prepMinutes: 30,
    menu: [
      { category: 'Shampoo', items: [
        { name: 'Tophimal Organic Herbal Anti-Hair Loss Nano Botox Shampoo Premium, 500 ml', price: 1799,
          description: 'Organic herbal shampoo with nano botox for hair that falls or breaks easily.',
          details: tophimal('500 ml', ['Organic herbal formula', 'For hair fall and breakage', 'Salon size bottle']) },
      ] },
      { category: 'Conditioner', items: [
        { name: 'Tophimal Maca Care Organic Herbal Anti Hair Loss Conditioner, 500 ml', price: 1799,
          description: 'Herbal conditioner with maca that softens hair and helps reduce hair loss.',
          details: tophimal('500 ml', ['Maca and organic herbs', 'Softens and detangles', 'Use after Tophimal shampoo']) },
      ] },
      { category: 'Hair mask', items: [
        { name: 'Tophimal Organic Herbal Damage Repair Hair Mask, Nano Botox Biotin, 500 ml', price: 1799,
          description: 'Deep repair mask with nano botox and biotin for dry, damaged or coloured hair.',
          details: tophimal('500 ml', ['Nano botox and biotin', 'For dry and damaged hair', 'Leave on 5 to 10 minutes']) },
      ] },
      { category: 'Hair serum', items: [
        { name: 'Tophimal Moroccan Argan Oil Hair Serum with Biotin and Vitamin E, 60 ml', price: 1150,
          description: 'Light argan oil serum that tames frizz and adds shine without making hair greasy.',
          details: tophimal('60 ml', ['Moroccan argan oil', 'Biotin and vitamin E', 'Use on damp or dry hair']) },
      ] },
      { category: 'Combo sets', items: [
        { name: 'Tophimal Anti-Hair Loss Nano Botox Biotin Shampoo and Conditioner Set, 500 ml each', price: 3600,
          description: 'Shampoo and conditioner pair for hair fall, in salon size bottles.',
          details: tophimal('2 x 500 ml', ['Shampoo and conditioner', 'Nano botox and biotin']) },
        { name: 'Tophimal Argan Oil and Coconut Protein Shampoo and Hair Mask Set, 500 ml each', price: 3600,
          description: 'Sulfate-free shampoo and hair mask for dry or damaged hair.',
          details: tophimal('2 x 500 ml', ['Sulfate free', 'Argan oil and coconut protein', 'For dry or damaged hair']) },
        { name: 'Tophimal Shampoo, Conditioner and Organic Herbal Hair Mask Set, 3 x 500 ml', price: 5400,
          description: 'The full Tophimal routine: shampoo, conditioner and hair mask.',
          details: tophimal('3 x 500 ml', ['Shampoo, conditioner and mask', 'Organic herbal formula']) },
        { name: 'Tophimal Nano Botox Biotin Hair Repair Travel Pack, 4 shampoo + 2 mask, 6 x 50 ml', price: 1440,
          description: 'Travel size shampoo and mask sachets, good for trying Tophimal or for trips.',
          details: tophimal('6 x 50 ml', ['4 shampoo and 2 mask', 'Travel size']) },
      ] },
      { category: 'Sun care', items: [
        { name: 'Tophimal UV Shield Defense SPF 50+ Sunscreen for Face and Body, 60 ml', price: 1799,
          description: 'Broad spectrum SPF 50+ sunscreen for face and body.',
          details: tophimal('60 ml', ['SPF 50+', 'Face and body']) },
        { name: 'Fairy Skin Premium Tinted Sunscreen SPF 50 PA++++, 50 g', price: 1550,
          description: 'Tinted sunscreen with sheer coverage and no white cast. Made in the Philippines.',
          details: { brand: 'Fairy Skin', unit: '50 g', origin: 'Philippines', highlights: ['SPF 50 PA++++', 'Tinted, sheer coverage', 'No white cast'] } },
        { name: 'Mamaearth Ultra Light Indian Sunscreen SPF 50 PA+++, 80 ml', price: 799,
          description: 'Light, non-greasy daily sunscreen with carrot seed and turmeric.',
          details: mamaearth('80 ml', ['SPF 50 PA+++', 'Light and non-greasy']) },
      ] },
      { category: 'Mamaearth face care', items: [
        { name: 'Mamaearth Ubtan Face Wash, 100 ml', price: 456, description: 'Turmeric and saffron face wash for a brighter look.', details: mamaearth('100 ml', ['Turmeric and saffron', 'All skin types']) },
        { name: 'Mamaearth Vitamin C Face Wash, 100 ml', price: 431, description: 'Vitamin C and turmeric face wash for dull skin.', details: mamaearth('100 ml', ['Vitamin C and turmeric', 'All skin types']) },
        { name: 'Mamaearth Tea Tree Face Wash, 100 ml', price: 456, description: 'Tea tree and neem face wash for oily, pimple-prone skin.', details: mamaearth('100 ml', ['Tea tree and neem', 'Oily skin']) },
        { name: 'Mamaearth Rice Face Wash, 100 ml', price: 456, description: 'Rice water and niacinamide face wash for glowing skin.', details: mamaearth('100 ml', ['Rice water and niacinamide', 'All skin types']) },
        { name: 'Mamaearth Multani Mitti Face Wash, 100 ml', price: 456, description: 'Multani mitti and rose face wash that controls oil.', details: mamaearth('100 ml', ['Multani mitti', 'Oil control']) },
        { name: 'Mamaearth Charcoal Face Wash, 100 ml', price: 456, description: 'Charcoal and coffee face wash that clears dirt and oil.', details: mamaearth('100 ml', ['Charcoal and coffee', 'Deep cleansing']) },
        { name: 'Mamaearth Oil-Free Face Moisturizer, 80 ml', price: 511, description: 'Light, oil-free moisturizer with apple cider vinegar.', details: mamaearth('80 ml', ['Oil free', 'For oily skin']) },
      ] },
    ],
  },
  {
    key: 'homeservices', name: 'Xaritoo Home Services', module: 'services', prepMinutes: 60,
    menu: [
      { category: 'Home help', items: [
        { name: 'Maid for a full day: Ful Maya', price: 1200,
          description: 'Ful Maya comes to your home for the day: cleaning, dishes, laundry and help in the kitchen.',
          details: { durationMin: 480, highlights: ['Full day, about 8 hours', 'Cleaning, dishes and laundry', 'Chat on your order to share details'] } },
      ] },
      { category: 'Tuition', items: [
        { name: 'Home tuition with Ramesh, one month', price: 10000,
          description: 'Ramesh teaches at your home. The fee is per student for one month of classes. Pick the day and time of the first class.',
          details: { durationMin: 60, highlights: ['Rs 10,000 per student per month', 'Classes at your home', 'Agree subjects and timing in the chat'] } },
      ] },
      { category: 'Repairs', items: [
        { name: 'Plumber visit, price agreed after inspection', price: 0,
          description: 'A plumber comes to see the job first. Describe the problem in the order chat; the price depends on the work and you agree it before any work starts.',
          details: { durationMin: 60, highlights: ['No fixed price: it depends on the work', 'Agree the price in the chat first', 'Leaks, taps, toilets and pipes'] } },
      ] },
    ],
  },
  // Local businesses in Biratchowk that agreed to be listed (details from their Google Business profiles, December 2026).
  {
    key: 'dajubhai', name: 'Daju Bhai Collection', module: 'ecommerce', prepMinutes: 30, owner: 'admin', city: 'Biratchowk',
    address: 'Koshi Haraicha, Biratchowk, Morang', phone: '+9779705974087', lat: 26.6683809, lng: 87.3824734,
    menu: [
      { category: 'Shoes and sandals', items: [
        { name: 'Shoes for men and women', price: 0, image: photo('1600269452121-4f2416e55c28'),
          description: `Casual shoes, sneakers and formal shoes. Write your size and the style you want in the order chat. ${inChat}`,
          details: { highlights: ['Men and women', 'Tell your size in the chat', 'Price confirmed before delivery'] } },
        { name: 'Sandals and slippers', price: 0,
          description: `Everyday sandals and slippers for the family. ${inChat}`,
          details: { highlights: ['Men, women and kids', 'Price confirmed before delivery'] } },
      ] },
      { category: 'Clothes', items: [
        { name: 'Clothes for men and women', price: 0, image: photo('1581655353564-df123a1eb820'),
          description: `T-shirts, shirts, trousers and seasonal wear. Share size and colour in the chat. ${inChat}`,
          details: { highlights: ['Tell size and colour in the chat', 'Price confirmed before delivery'] } },
      ] },
    ],
  },
  {
    key: 'abcollection', name: 'AB collection', module: 'ecommerce', prepMinutes: 30, owner: 'admin', city: 'Biratchowk',
    address: 'Koshi Haraicha, Biratchowk, Morang', phone: '+9779817013104', lat: 26.6684867, lng: 87.3821604,
    menu: [
      { category: 'Clothes', items: [
        { name: "Women's clothing", price: 0, image: photo('1583743814966-8936f5b7be1a'),
          description: `Kurtas, tops, dresses and winter wear. Share size and colour in the chat. ${inChat}`,
          details: { highlights: ['Tell size and colour in the chat', 'Price confirmed before delivery'] } },
        { name: "Men's clothing", price: 0,
          description: `Shirts, T-shirts, trousers and jackets. ${inChat}`,
          details: { highlights: ['Tell size and colour in the chat', 'Price confirmed before delivery'] } },
      ] },
    ],
  },
  {
    key: 'nepalirika', name: 'Nepalirika Hotel', module: 'stays', prepMinutes: 60, owner: 'admin', city: 'Biratchowk',
    address: 'Sundarharaincha-9, Biratchowk, Morang', phone: '+9779802761000', lat: 26.6642894, lng: 87.3805141,
    menu: [
      { category: 'Rooms', items: [
        { name: 'Room stay, per night', price: 0,
          description: 'Book your check-in day. Set the quantity to the number of nights and say how many guests in the chat; the hotel confirms the room and the rate before you arrive. Check-in 2 pm, check-out 12 noon.',
          details: { durationMin: 1320, highlights: ['3-star hotel with 135 rooms', 'Check-in 2 pm, check-out 12 noon', 'Rate confirmed by the hotel in the chat'] } },
      ] },
      { category: 'Events', items: [
        { name: 'Wedding, party or conference hall enquiry', price: 0,
          description: 'Tell the hotel the date, the number of guests and what you need in the chat. They reply with options and prices.',
          details: { durationMin: 60, highlights: ['Venues for weddings and conferences', 'Catering available', 'Quote given in the chat'] } },
      ] },
    ],
  },
];
