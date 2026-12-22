/**
 * Photos for the launch listings, filled in only where a store or item has none, so an owner's
 * own photos are never replaced.
 * - Tophimal: the brand's own product photos from tophimal.com.np.
 * - Everything else: free Unsplash photos (Unsplash licence) that show the kind of product or
 *   service; owners should replace them with photos of their own shop.
 * - Mamaearth and Fairy Skin: none here; those packshots belong to the brands, so the seller
 *   uploads official photos from the supplier.
 */
const T = (p: string) => `https://tophimal.com.np/wp-content/uploads/${p}`;
const U = (id: string, w = 800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

/** Store key -> cover photo. */
export const STORE_COVERS: Record<string, string> = {
  tophimal: T('2025/12/Tophimal-Hair-Mask-and-Shampoo--scaled.png'),
  homeservices: U('1581578731548-c64695cc6952', 1200),
  dajubhai: U('1441984904996-e0b6ba687e04', 1200),
  abcollection: U('1562157873-818bc0726f68', 1200),
  nepalirika: U('1621293954908-907159247fc8', 1200),
};

/** Item name (exact, as in the launch catalog) -> photos, main photo first. */
export const ITEM_PHOTOS: Record<string, string[]> = {
  // Tophimal
  'Tophimal Organic Herbal Anti-Hair Loss Nano Botox Shampoo Premium, 500 ml': [T('2025/12/product-image.jpg')],
  'Tophimal Maca Care Organic Herbal Anti Hair Loss Conditioner, 500 ml': [T('2025/12/Herbal-Anti-Hair-imag.jpg')],
  'Tophimal Organic Herbal Damage Repair Hair Mask, Nano Botox Biotin, 500 ml': [
    T('2025/12/5ff81f8bdf0ffebe32a136ae7ef6eac6.jpg_720x720q80.jpg_.webp'),
    T('2025/12/1cfc12760707f519bb526183c6e3d0da.jpg_720x720q80.jpg_.webp'),
    T('2025/12/bf3eb50e8aefc7b821caccd0d2244907.jpg_720x720q80.jpg_.webp'),
  ],
  'Tophimal Moroccan Argan Oil Hair Serum with Biotin and Vitamin E, 60 ml': [
    T('2026/08/ChatGPT-Image-Aug-13-2026-07_06_04-PM.png'),
    T('2026/08/ChatGPT-Image-Aug-11-2026-12_09_32-AM-1.png'),
    T('2026/08/ChatGPT-Image-Aug-11-2026-12_12_39-AM.png'),
  ],
  'Tophimal Anti-Hair Loss Nano Botox Biotin Shampoo and Conditioner Set, 500 ml each': [
    T('2025/12/6.jpg'),
    T('2025/12/a6850782ceac3dcea657f177438360cf.jpg_720x720q80.jpg_.webp'),
    T('2025/12/7b6736987434b0438eb30980fa88fb39.jpg_720x720q80.jpg_.webp'),
  ],
  'Tophimal Argan Oil and Coconut Protein Shampoo and Hair Mask Set, 500 ml each': [
    T('2025/12/Tophimal-Hair-Mask-and-Shampoo--scaled.png'),
    T('2025/12/Tophimal-Shampoo-gallery-image-2.webp'),
    T('2025/12/Tophimal-Shampoo-gallery-image-3.webp'),
    T('2025/12/Tophimal-Shampoo-gallery-image-4.webp'),
  ],
  'Tophimal Shampoo, Conditioner and Organic Herbal Hair Mask Set, 3 x 500 ml': [
    T('2025/12/15.jpg'), T('2025/12/19.jpg'), T('2025/12/18.jpg'), T('2025/12/17.jpg'),
  ],
  'Tophimal Nano Botox Biotin Hair Repair Travel Pack, 4 shampoo + 2 mask, 6 x 50 ml': [
    T('2026/11/Travel-Pack-Shoot.png'),
    T('2026/11/TOPHIMAL-Hair-Repair-Travel-Ritual-Carousel.png'),
    T('2026/11/TOPHIMAL-Travel-Hair-Repair-Ritual-1.png'),
  ],
  'Tophimal UV Shield Defense SPF 50+ Sunscreen for Face and Body, 60 ml': [
    T('2025/12/UV-Shield-Defense-image.jpg'),
    T('2025/12/50d6673089b720af7fd0bdea8a057732.png_720x720q80.png_.webp'),
  ],
  // Xaritoo Home Services
  'Maid for a full day: Ful Maya': [U('1758273238415-01ec03d9ef27'), U('1686178827149-6d55c72d81df'), U('1556911220-bff31c812dba')],
  'Home tuition with Ramesh, one month': [U('1503676260728-1c00da094a0b'), U('1522202176988-66273c2fd55f')],
  'Plumber visit, price agreed after inspection': [U('1585704032915-c3400ca199e7')],
  // Daju Bhai Collection
  'Shoes for men and women': [U('1600269452121-4f2416e55c28'), U('1595950653106-6c9ebd614d3a')],
  'Sandals and slippers': [U('1603487742131-4160ec999306'), U('1596523027665-9da35ced2388')],
  'Clothes for men and women': [U('1581655353564-df123a1eb820'), U('1532453288672-3a27e9be9efd')],
  // AB collection
  "Women's clothing": [U('1558769132-cb1aea458c5e'), U('1441984904996-e0b6ba687e04')],
  "Men's clothing": [U('1603252109303-2751441dd157'), U('1561053720-76cd73ff22c3')],
  // Nepalirika Hotel
  'Room stay, per night': [U('1618773928121-c32242e63f39'), U('1631049307264-da0ec9d70304'), U('1582719478250-c89cae4dc85b')],
  'Wedding, party or conference hall enquiry': [U('1763429338698-439aa108e7fb'), U('1542665952-14513db15293')],
};
