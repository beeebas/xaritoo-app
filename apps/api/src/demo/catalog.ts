/**
 * Sample catalog used to preview Xaritoo before real businesses join.
 * Store names are invented. Photos are from Unsplash (free for commercial use, https://unsplash.com/license).
 * Prices are in rupees here and converted to paisa when loaded.
 */
import type { ItemDetails } from '../db/schema';

/** Bump when the catalog changes so servers that already loaded an older one refresh it. */
export const CATALOG_VERSION = 3;

const u = (id: string, w = 800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

export type DemoItem = {
  name: string; description: string; price: number; discount?: number; image?: string; isVeg?: boolean;
  variations?: { name: string; price: number }[]; addons?: { name: string; price: number }[]; stock?: number;
  details?: ItemDetails;
};
export type DemoStore = {
  key: string; name: string; module: 'food' | 'grocery' | 'ecommerce' | 'pharmacy' | 'services' | 'wholesale'; area: string; cover: string;
  prepMinutes: number; minOrder: number; packagingFee: number; everywhere: boolean;
  menu: { category: string; items: DemoItem[] }[];
};

export const DEMO_STORES: DemoStore[] = [
  {
    key: 'momo', name: 'Himalayan Momo Kitchen', module: 'food', area: 'Thamel', cover: u('1534422298391-e4f8c172dddb', 1200),
    prepMinutes: 20, minOrder: 200, packagingFee: 20, everywhere: true,
    menu: [
      { category: 'Steamed momo', items: [
        { details: { unit: 'Plate of 5 or 10', highlights: ['Folded fresh every morning', 'Comes with tomato-sesame achar', 'Ready in about 20 minutes'] }, name: 'Buff steamed momo', description: 'Ten hand-folded dumplings with tomato and sesame achar.', price: 220, image: u('1694923450868-b432a8ee52aa'), isVeg: false,
          variations: [{ name: 'Half plate (5)', price: 130 }, { name: 'Full plate (10)', price: 220 }] },
        { details: { unit: 'Plate of 5 or 10', highlights: ['Minced chicken with ginger and coriander', 'Comes with tomato-sesame achar'] }, name: 'Chicken steamed momo', description: 'Juicy minced chicken with ginger, garlic and coriander.', price: 250, image: u('1783699373851-7dc900256c25'), isVeg: false,
          variations: [{ name: 'Half plate (5)', price: 150 }, { name: 'Full plate (10)', price: 250 }] },
        { name: 'Veg steamed momo', description: 'Cabbage, carrot, paneer and spring onion filling.', price: 180, image: u('1647999019630-dabe1a837693'), isVeg: true },
      ] },
      { category: 'Jhol and fried', items: [
        { name: 'Chicken jhol momo', description: 'Steamed momo served in a warm, tangy sesame-tomato soup.', price: 280, discount: 250, image: u('1738608084602-f9543952188e'), isVeg: false },
        { name: 'Buff kothey momo', description: 'Pan-fried on one side until crisp, soft on top.', price: 260, image: u('1687068328974-13261a846e58'), isVeg: false,
          addons: [{ name: 'Extra achar', price: 30 }, { name: 'Cheese', price: 60 }] },
        { name: 'Chilli momo', description: 'Fried momo tossed with peppers, onion and chilli sauce.', price: 300, image: u('1670300522639-ce378e5d23a1'), isVeg: false },
      ] },
      { category: 'Drinks', items: [
        { name: 'Masala chiya', description: 'Milk tea brewed with cardamom, ginger and cloves.', price: 60, isVeg: true },
        { name: 'Lemon soda', description: 'Fresh lime with soda, sweet or salted.', price: 90, isVeg: true },
      ] },
    ],
  },
  {
    key: 'thakali', name: 'Mustang Thakali Bhansa', module: 'food', area: 'Jhamsikhel', cover: u('1742281257687-092746ad6021', 1200),
    prepMinutes: 25, minOrder: 300, packagingFee: 30, everywhere: true,
    menu: [
      { category: 'Thakali sets', items: [
        { details: { unit: '1 set for one person', highlights: ['Refills of rice and dal not included in delivery', 'Gundruk, saag and three achars'], specs: [{ label: 'Serves', value: '1' }] }, name: 'Chicken Thakali set', description: 'Rice, black dal, chicken curry, gundruk, saag, aloo and three achars.', price: 550, image: u('1743674453123-93356ade2891'), isVeg: false },
        { name: 'Mutton Thakali set', description: 'Slow-cooked mutton with the full Thakali spread.', price: 750, image: u('1589778655375-3e622a9fc91c'), isVeg: false },
        { name: 'Veg Thakali set', description: 'Seasonal vegetables, paneer, dal, rice and achar.', price: 450, discount: 399, image: u('1588644525273-f37b60d78512'), isVeg: true },
      ] },
      { category: 'Snacks', items: [
        { name: 'Aloo sadheko', description: 'Spiced potato salad with mustard oil and timur.', price: 180, image: u('1593252719532-53f183016149'), isVeg: true },
        { name: 'Chicken sekuwa', description: 'Charcoal-grilled chicken marinated in Nepali spices.', price: 420, image: u('1542367592-8849eb950fd8'), isVeg: false },
      ] },
    ],
  },
  {
    key: 'pizza', name: 'Napoli Wood Fire Pizza', module: 'food', area: 'Lazimpat', cover: u('1513104890138-7c749659a591', 1200),
    prepMinutes: 25, minOrder: 400, packagingFee: 40, everywhere: false,
    menu: [
      { category: 'Pizza', items: [
        { name: 'Margherita', description: 'Tomato, mozzarella and fresh basil on a thin wood-fired base.', price: 650, image: u('1574071318508-1cdbab80d002'), isVeg: true,
          variations: [{ name: '9 inch', price: 650 }, { name: '12 inch', price: 950 }] },
        { name: 'Pepperoni', description: 'Spicy pepperoni, mozzarella and oregano.', price: 850, image: u('1534308983496-4fabb1a015ee'), isVeg: false,
          variations: [{ name: '9 inch', price: 850 }, { name: '12 inch', price: 1250 }] },
        { name: 'Chicken mushroom', description: 'Roast chicken, mushrooms, olives and red onion.', price: 900, discount: 799, image: u('1604382354936-07c5d9983bd3'), isVeg: false },
        { name: 'Farmhouse veg', description: 'Peppers, onion, sweetcorn, olives and cherry tomato.', price: 750, image: u('1593560708920-61dd98c46a4e'), isVeg: true },
      ] },
    ],
  },
  {
    key: 'burger', name: 'Burger Yard', module: 'food', area: 'Durbar Marg', cover: u('1550547660-d9450f859349', 1200),
    prepMinutes: 18, minOrder: 300, packagingFee: 30, everywhere: true,
    menu: [
      { category: 'Burgers', items: [
        { name: 'Classic chicken burger', description: 'Crispy chicken thigh, lettuce, tomato and house mayo.', price: 450, image: u('1568901346375-23c9450c58cd'), isVeg: false,
          addons: [{ name: 'Cheese slice', price: 50 }, { name: 'Fries', price: 150 }] },
        { name: 'Double smash burger', description: 'Two buff patties, cheddar, pickles and burger sauce.', price: 650, image: u('1572802419224-296b0aeee0d9'), isVeg: false },
        { name: 'Paneer tikka burger', description: 'Grilled paneer, mint chutney and onion.', price: 420, image: u('1586190848861-99aa4a171e90'), isVeg: true },
      ] },
      { category: 'Combos', items: [
        { name: 'Burger, fries and drink', description: 'Any classic burger with fries and a soft drink.', price: 720, discount: 650, image: u('1763689389824-dd2cea2e5772'), isVeg: false },
      ] },
    ],
  },
  {
    key: 'cafe', name: 'Third Pole Coffee', module: 'food', area: 'Pulchowk', cover: u('1511081692775-05d0f180a065', 1200),
    prepMinutes: 12, minOrder: 200, packagingFee: 20, everywhere: true,
    menu: [
      { category: 'Coffee', items: [
        { name: 'Cafe latte', description: 'Double shot of Nepali arabica with steamed milk.', price: 280, image: u('1509042239860-f550ce710b93'), isVeg: true,
          variations: [{ name: 'Regular', price: 280 }, { name: 'Large', price: 340 }] },
        { name: 'Cappuccino', description: 'Espresso with a thick layer of milk foam.', price: 260, image: u('1775651411797-a954f3805329'), isVeg: true },
        { name: 'Iced Americano', description: 'Espresso over ice and cold water.', price: 240, isVeg: true },
      ] },
      { category: 'Bakery', items: [
        { name: 'Butter croissant', description: 'Flaky, baked fresh every morning.', price: 180, image: u('1542372147193-a7aca54189cd'), isVeg: true },
      ] },
    ],
  },
  {
    key: 'bakery', name: 'Sweet Crumb Bakery', module: 'food', area: 'Baneshwor', cover: u('1583338917451-face2751d8d5', 1200),
    prepMinutes: 15, minOrder: 300, packagingFee: 30, everywhere: false,
    menu: [
      { category: 'Cakes', items: [
        { name: 'Black forest cake', description: 'Chocolate sponge, cream and cherries.', price: 1100, image: u('1626263468007-a9e0cf83f1ac'), isVeg: true,
          variations: [{ name: '1 pound', price: 1100 }, { name: '2 pound', price: 2000 }] },
        { name: 'Strawberry cream cake', description: 'Vanilla sponge with fresh strawberries and cream.', price: 1250, image: u('1542826438-bd32f43d626f'), isVeg: true,
          variations: [{ name: '1 pound', price: 1250 }, { name: '2 pound', price: 2300 }] },
        { name: 'Chocolate cupcakes, box of 4', description: 'Rich chocolate with ganache topping.', price: 480, discount: 420, image: u('1595144780677-6d0b5abbd089'), isVeg: true },
      ] },
    ],
  },
  {
    key: 'mart', name: 'Daily Fresh Mart', module: 'grocery', area: 'Kalimati', cover: u('1542838132-92c53300491e', 1200),
    prepMinutes: 15, minOrder: 500, packagingFee: 0, everywhere: true,
    menu: [
      { category: 'Fresh vegetables', items: [
        { details: { unit: '3 kg basket', origin: 'Kavre and Kathmandu valley farms', highlights: ['Picked within 24 hours', 'Contents change with the season'] }, name: 'Mixed vegetable basket, 3 kg', description: 'Seasonal tomatoes, potatoes, onions, cauliflower and greens.', price: 480, image: u('1597362925123-77861d3fbac7'), isVeg: true, stock: 40 },
        { name: 'Cauliflower and broccoli pack, 1 kg', description: 'Fresh from Kavre farms.', price: 220, image: u('1591586116988-62fe65164f8d'), isVeg: true, stock: 30 },
        { name: 'Bell pepper mix, 500 g', description: 'Red, yellow and green peppers.', price: 260, image: u('1590779033100-9f60a05a013d'), isVeg: true, stock: 25 },
      ] },
      { category: 'Fruits', items: [
        { name: 'Bananas, 12 pcs', description: 'Ripe local bananas.', price: 180, image: u('1571771894821-ce9b6c11b08e'), isVeg: true, stock: 60 },
        { name: 'Oranges, 1 kg', description: 'Sweet Sindhuli oranges in season.', price: 240, discount: 199, image: u('1557800636-894a64c1696f'), isVeg: true, stock: 50 },
        { name: 'Strawberries, 250 g', description: 'Fresh, hand-picked.', price: 320, image: u('1601004890684-d8cbf643f5f2'), isVeg: true, stock: 20 },
        { name: 'Pineapple, 1 pc', description: 'Whole, ripe and ready to cut.', price: 250, image: u('1550258987-190a2d41a8ba'), isVeg: true, stock: 15 },
      ] },
      { category: 'Daily staples', items: [
        { name: 'Basmati rice, 5 kg', description: 'Long-grain aged rice that cooks up fluffy and separate, for everyday bhat, pulao and biryani.', price: 1150, image: u('1686820740687-426a7b9b2043'), isVeg: true, stock: 40 },
        { name: 'Musuro dal, 1 kg', description: 'Split red lentils that cook soft in 20 minutes. The base of a daily dal-bhat.', price: 210, image: u('1596040033229-a9821ebd058d'), isVeg: true, stock: 60 },
        { name: 'Sunflower oil, 1 L', description: 'Refined cooking oil.', price: 330, isVeg: true, stock: 50 },
        { name: 'Fresh milk, 1 L', description: 'Pasteurised full-cream milk from Nepali dairy farms, delivered chilled.', price: 120, isVeg: true, stock: 80 },
        { name: 'Farm eggs, tray of 30', description: 'Fresh brown eggs from poultry farms in Chitwan and Kavre.', price: 540, discount: 499, image: u('1506976785307-8732e854ad03'), isVeg: false, stock: 40 },
      ] },
    ],
  },
  {
    key: 'organic', name: 'Green Valley Organics', module: 'grocery', area: 'Bhaisepati', cover: u('1550989460-0adf9ea622e2', 1200),
    prepMinutes: 20, minOrder: 600, packagingFee: 0, everywhere: false,
    menu: [
      { category: 'Organic produce', items: [
        { name: 'Organic salad box', description: 'Lettuce, cucumber, cherry tomato and radish.', price: 390, image: u('1518843875459-f738682238a6'), isVeg: true, stock: 20 },
        { name: 'Seasonal fruit basket', description: 'Grapes, mango, pineapple and kiwi.', price: 1200, discount: 1050, image: u('1619566636858-adf3ef46400b'), isVeg: true, stock: 10 },
        { name: 'Pomegranate, 2 pcs', description: 'Large and juicy.', price: 300, image: u('1615485925600-97237c4fc1ec'), isVeg: true, stock: 25 },
      ] },
    ],
  },
  {
    key: 'pantry', name: 'Himalayan Pantry', module: 'grocery', area: 'Baluwatar', cover: u('1581600140682-d4e68c8cde32', 1200),
    prepMinutes: 15, minOrder: 500, packagingFee: 0, everywhere: true,
    menu: [
      { category: 'Tea and coffee', items: [
        { name: 'Ilam orthodox black tea, 250 g', description: 'Whole-leaf black tea from the hill gardens of Ilam in eastern Nepal. Bright, malty cup that also makes a strong chiya with milk.', price: 650, discount: 590, image: u('1763617702099-d956f3fd8324'), isVeg: true, stock: 35,
          details: { brand: 'Himalayan Pantry', unit: '250 g pouch', origin: 'Ilam, Koshi Province', highlights: ['Whole orthodox leaf, not CTC', 'Brew 3 to 4 minutes at 95°C', 'Good plain or with milk and sugar'], specs: [{ label: 'Type', value: 'Black tea, orthodox' }, { label: 'Harvest', value: 'Second flush' }, { label: 'Shelf life', value: '18 months sealed' }] } },
        { name: 'Gulmi arabica coffee beans, 250 g', description: 'Medium-roast arabica grown on the hills of Gulmi. Notes of brown sugar, citrus and cocoa.', price: 850, image: u('1524350876685-274059332603'), isVeg: true, stock: 25,
          variations: [{ name: 'Whole beans', price: 850 }, { name: 'Ground for filter', price: 850 }, { name: 'Ground for espresso', price: 880 }],
          details: { brand: 'Himalayan Pantry', unit: '250 g bag', origin: 'Gulmi, Lumbini Province', highlights: ['100% Nepali arabica', 'Roasted in Kathmandu every week', 'Choose whole beans or ground'], specs: [{ label: 'Roast', value: 'Medium' }, { label: 'Altitude', value: '1,100 to 1,600 m' }, { label: 'Process', value: 'Washed' }] } },
        { name: 'Ilam green tea, 100 g', description: 'Light, grassy green tea rolled by hand in Ilam. Low in bitterness when brewed at 80°C.', price: 420, image: u('1567922045116-2a00fae2ed03'), isVeg: true, stock: 30,
          details: { brand: 'Himalayan Pantry', unit: '100 g tin', origin: 'Ilam, Koshi Province', highlights: ['Hand-rolled leaf', 'Brew 2 minutes at 80°C', 'Re-steep up to 3 times'], specs: [{ label: 'Type', value: 'Green tea' }, { label: 'Caffeine', value: 'Low to medium' }] } },
      ] },
      { category: 'Honey and spices', items: [
        { name: 'Wild Himalayan honey, 500 g', description: 'Raw multiflora honey collected from hives in the middle hills. Unheated and unfiltered, so it may crystallise in winter.', price: 950, discount: 850, image: u('1587049352851-8d4e89133924'), isVeg: true, stock: 20,
          details: { brand: 'Himalayan Pantry', unit: '500 g glass jar', origin: 'Makwanpur and Sindhuli', highlights: ['Raw and unheated', 'No added sugar or syrup', 'Crystals melt in warm water'], specs: [{ label: 'Flowers', value: 'Mixed wildflower and chiuri' }, { label: 'Storage', value: 'Room temperature, away from sunlight' }] } },
        { name: 'Timur (Nepali Sichuan pepper), 100 g', description: 'Citrusy, tingling pepper from the western hills. Grind fresh for achar, sadheko and pickles.', price: 280, image: u('1581600140682-d4e68c8cde32'), isVeg: true, stock: 40,
          details: { brand: 'Himalayan Pantry', unit: '100 g pouch', origin: 'Rukum and Salyan, Karnali', highlights: ['Whole dried berries', 'Seeds removed', 'Use a pinch, it is strong'] } },
        { name: 'Everyday masala box', description: 'Turmeric, cumin, coriander, chilli, garam masala and fenugreek in one box with six tins.', price: 790, image: u('1596040033229-a9821ebd058d'), isVeg: true, stock: 15,
          details: { brand: 'Himalayan Pantry', unit: '6 tins, 50 g each', highlights: ['Freshly ground in small batches', 'Refill packs available in store'], specs: [{ label: 'Contents', value: 'Besar, jeera, dhaniya, khursani, garam masala, methi' }] } },
      ] },
      { category: 'Rice and grains', items: [
        { name: 'Jumla marsi red rice, 2 kg', description: 'Short-grain red rice grown at 2,500 m in Jumla. Nutty, filling and higher in fibre than white rice.', price: 560, image: u('1686820740687-426a7b9b2043'), isVeg: true, stock: 25,
          details: { brand: 'Himalayan Pantry', unit: '2 kg bag', origin: 'Jumla, Karnali Province', highlights: ['Grown without chemical fertiliser', 'Soak 30 minutes before cooking', 'Cooks in about 25 minutes'] } },
      ] },
    ],
  },
  {
    key: 'trek', name: 'Basecamp Gear Store', module: 'ecommerce', area: 'Thamel', cover: u('1553062407-98eeb64c6a62', 1200),
    prepMinutes: 30, minOrder: 0, packagingFee: 0, everywhere: true,
    menu: [
      { category: 'Bags', items: [
        { name: 'Everyday backpack, 25 L', description: 'Water-resistant city and day-hike backpack with a padded 15.6 inch laptop sleeve and two side bottle pockets.', price: 3800, discount: 3290, image: u('1553062407-98eeb64c6a62'), stock: 18,
          variations: [{ name: 'Black', price: 3290 }, { name: 'Olive', price: 3290 }],
          details: { brand: 'Basecamp', unit: '1 backpack', highlights: ['Fits a 15.6 inch laptop', 'Water-resistant 600D polyester', 'Padded straps and back panel'], specs: [{ label: 'Capacity', value: '25 litres' }, { label: 'Weight', value: '780 g' }, { label: 'Size', value: '48 x 30 x 18 cm' }, { label: 'Warranty', value: '1 year on zips and seams' }] } },
        { name: 'Leather day pack, brown', description: 'Full-grain buffalo leather backpack, handmade in Kathmandu. Softens and darkens with use.', price: 7500, image: u('1622560480605-d83c853bc5c3'), stock: 6,
          details: { brand: 'Basecamp', unit: '1 backpack', origin: 'Handmade in Kathmandu', highlights: ['Full-grain leather', 'Brass buckles', 'Cotton lining'], specs: [{ label: 'Capacity', value: '18 litres' }, { label: 'Care', value: 'Leather balm every 3 months' }] } },
      ] },
    ],
  },
  {
    key: 'fashion', name: 'Urban Threads', module: 'ecommerce', area: 'New Road', cover: u('1562157873-818bc0726f68', 1200),
    prepMinutes: 30, minOrder: 0, packagingFee: 0, everywhere: true,
    menu: [
      { category: 'T-shirts', items: [
        { name: 'Essential cotton tee, white', description: '100% combed cotton, regular fit.', price: 990, discount: 799, image: u('1581655353564-df123a1eb820'), stock: 50,
          variations: [{ name: 'S', price: 799 }, { name: 'M', price: 799 }, { name: 'L', price: 799 }, { name: 'XL', price: 849 }] },
        { name: 'Essential cotton tee, black', description: '100% combed cotton, regular fit.', price: 990, discount: 799, image: u('1583743814966-8936f5b7be1a'), stock: 50,
          variations: [{ name: 'S', price: 799 }, { name: 'M', price: 799 }, { name: 'L', price: 799 }, { name: 'XL', price: 849 }] },
        { name: 'Long sleeve crew, white', description: 'Mid-weight cotton for cooler days.', price: 1450, image: u('1620799140408-edc6dcb6d633'), stock: 30 },
      ] },
      { category: 'Footwear', items: [
        { details: { unit: '1 pair', highlights: ['Leather upper', 'Cushioned rubber sole', 'Free size exchange within 7 days if unworn'], specs: [{ label: 'Sizes', value: 'EU 40 to 43' }] }, name: 'Everyday white sneakers', description: 'Leather upper, cushioned sole.', price: 4500, discount: 3990, image: u('1600269452121-4f2416e55c28'), stock: 20,
          variations: [{ name: 'EU 40', price: 3990 }, { name: 'EU 41', price: 3990 }, { name: 'EU 42', price: 3990 }, { name: 'EU 43', price: 3990 }] },
        { name: 'Pastel runner sneakers', description: 'Lightweight knit for walking and gym.', price: 3800, image: u('1595950653106-6c9ebd614d3a'), stock: 15 },
      ] },
    ],
  },
  {
    key: 'gadget', name: 'Gadget Point', module: 'ecommerce', area: 'Putalisadak', cover: u('1546435770-a3e426bf472b', 1200),
    prepMinutes: 30, minOrder: 0, packagingFee: 0, everywhere: true,
    menu: [
      { category: 'Audio', items: [
        { details: { unit: '1 headset', highlights: ['Active noise cancelling', '40-hour battery', 'Folds flat for travel'], specs: [{ label: 'Bluetooth', value: '5.3' }, { label: 'Driver', value: '40 mm' }, { label: 'Warranty', value: '1 year' }] }, name: 'Wireless over-ear headphones', description: 'Bluetooth 5.3, 40-hour battery, active noise cancelling.', price: 8500, discount: 7499, image: u('1618366712010-f4ae9c647dcb'), stock: 12 },
        { name: 'Studio headphones', description: 'Closed-back, 50 mm drivers, detachable cable.', price: 6200, image: u('1583394838336-acd977736f90'), stock: 8 },
        { name: 'Classic wired headphones', description: 'Warm sound with a 3.5 mm jack.', price: 2400, image: u('1484704849700-f032a568e944'), stock: 20 },
        { name: 'True wireless earbuds', description: 'Bluetooth 5.3 earbuds with touch controls, 30 hours of play with the case and USB-C charging.', price: 3500, discount: 2999, image: u('1590658268037-6bf12165a8df'), stock: 25,
          variations: [{ name: 'Black', price: 2999 }, { name: 'White', price: 2999 }],
          details: { unit: '1 pair with charging case', highlights: ['30 hours with the case', 'Splash resistant (IPX4)', 'USB-C fast charge'], specs: [{ label: 'Bluetooth', value: '5.3' }, { label: 'Battery', value: '6 h per charge, 30 h with case' }, { label: 'Warranty', value: '6 months' }] } },
      ] },
      { category: 'Wearables', items: [
        { details: { unit: '1 watch', highlights: ['Heart rate and SpO2', 'Sleep tracking', '10-day battery'], specs: [{ label: 'Screen', value: '1.4 inch AMOLED' }, { label: 'Water resistance', value: '5 ATM' }, { label: 'Warranty', value: '1 year' }] }, name: 'Fitness smartwatch', description: 'Heart rate, sleep tracking and 10-day battery.', price: 5500, discount: 4799, image: u('1579586337278-3befd40fd17a'), stock: 15 },
        { name: 'Sport smartwatch, black', description: 'Water resistant with GPS.', price: 7800, image: u('1624096104992-9b4fa3a279dd'), stock: 6 },
      ] },
    ],
  },
  {
    key: 'beauty', name: 'Glow Skin Studio', module: 'ecommerce', area: 'Labim Mall area', cover: u('1785581778868-79100f7fe56c', 1200),
    prepMinutes: 25, minOrder: 0, packagingFee: 0, everywhere: false,
    menu: [
      { category: 'Skincare', items: [
        { details: { unit: '30 ml dropper bottle', highlights: ['Use mornings before sunscreen', 'Patch test before first use'] }, name: 'Vitamin C face serum, 30 ml', description: 'Brightening serum for daily use.', price: 1800, discount: 1550, image: u('1608571423902-eed4a5ad8108'), stock: 25 },
        { name: 'Daily body lotion, 200 ml', description: 'Fast-absorbing, for dry skin.', price: 950, image: u('1620916566398-39f1143ab7be'), stock: 40 },
        { name: 'Hydrating hand cream, 75 ml', description: 'Non-greasy with shea butter.', price: 650, image: u('1619451427882-6aaaded0cc61'), stock: 30 },
      ] },
      { category: 'Makeup', items: [
        { name: 'Everyday makeup kit', description: 'Foundation, blush, lip tint and brush.', price: 3200, discount: 2799, image: u('1583209814683-c023dd293cc6'), stock: 10 },
      ] },
    ],
  },
  {
    key: 'pharmacy', name: 'Sanjeevani Health Pharmacy', module: 'pharmacy', area: 'Maharajgunj', cover: u('1631549916768-4119b2e5f926', 1200),
    prepMinutes: 15, minOrder: 0, packagingFee: 0, everywhere: true,
    menu: [
      { category: 'Everyday care', items: [
        { details: { unit: 'Box of 3 plies x 50', highlights: ['3-layer filter', 'Soft ear loops'] }, name: 'Surgical face masks, box of 50', description: 'Disposable 3-ply masks for daily use.', price: 450, discount: 399, image: u('1584634731339-252c581abfc5'), stock: 60 },
        { details: { unit: '500 ml pump bottle', highlights: ['70% alcohol', 'Dries in seconds'] }, name: 'Hand sanitizer, 500 ml', description: 'Alcohol-based hand rub with aloe.', price: 380, image: u('1584744982491-665216d95f8b'), stock: 40 },
        { details: { unit: 'Pack of 10 sachets', highlights: ['WHO formula', 'Mix one sachet in one litre of clean water'] }, name: 'Oral rehydration salts, 10 sachets', description: 'Replaces fluids and salts lost to diarrhoea or heat.', price: 150, image: u('1584308666744-24d5c474f2ae'), stock: 80 },
      ] },
      { category: 'Pain and fever', items: [
        { details: { unit: 'Strip of 10 tablets', highlights: ['Read the leaflet before use', 'Ask the pharmacist if you take other medicines'] }, name: 'Paracetamol 500 mg, strip of 10', description: 'For fever and mild pain. Over the counter.', price: 30, image: u('1587854692152-cbe660dbde88'), stock: 200 },
        { details: { unit: '1 digital thermometer', highlights: ['Reads in about 60 seconds', 'Beeps when done'] }, name: 'Digital thermometer', description: 'Oral or underarm, with a memory of the last reading.', price: 350, image: u('1584515933487-779824d29309'), stock: 25 },
      ] },
      { category: 'Prescription medicines', items: [
        { details: { rx: true, unit: 'Strip of 10 capsules', highlights: ['Sold only with a valid prescription', 'The pharmacist checks your prescription before sending'] }, name: 'Amoxicillin 500 mg, strip of 10', description: 'Antibiotic. Needs a doctor\'s prescription.', price: 120, image: u('1471864190281-a93a3070b6de'), stock: 50 },
        { details: { rx: true, unit: 'Strip of 10 tablets', highlights: ['Sold only with a valid prescription'] }, name: 'Metformin 500 mg, strip of 10', description: 'For type 2 diabetes. Needs a doctor\'s prescription.', price: 60, image: u('1576602976047-174e57a47881'), stock: 80 },
      ] },
    ],
  },
  {
    key: 'homeservice', name: 'GharSathi Home Services', module: 'services', area: 'Baneshwor', cover: u('1581578731548-c64695cc6952', 1200),
    prepMinutes: 60, minOrder: 0, packagingFee: 0, everywhere: true,
    menu: [
      { category: 'Repairs', items: [
        { details: { durationMin: 60, highlights: ['Leaks, taps, toilets and pipes', 'Parts charged separately at shop price', 'Pay after the work is done'] }, name: 'Plumber visit, first hour', description: 'A verified plumber comes to your home with tools.', price: 800, image: u('1585704032915-c3400ca199e7') },
        { details: { durationMin: 60, highlights: ['Switches, sockets, wiring and fans', 'Parts charged separately'] }, name: 'Electrician visit, first hour', description: 'A licensed electrician for home repairs and fittings.', price: 900, image: u('1621905251189-08b45d6a269e') },
        { details: { durationMin: 90, highlights: ['Filter clean and gas check', 'Split and window units'] }, name: 'AC servicing, one unit', description: 'Cleaning and check-up so your AC cools well again.', price: 1500, discount: 1299, image: u('1607863680198-23d4b2565df0') },
      ] },
      { category: 'Cleaning', items: [
        { details: { durationMin: 240, highlights: ['Two cleaners with supplies', 'Kitchen, bathrooms, floors and windows'] }, name: 'Deep cleaning, 2-bedroom flat', description: 'Top-to-bottom cleaning for a 2BHK.', price: 4500, discount: 3999, image: u('1563453392212-326f5e854473'),
          variations: [{ name: '1 bedroom', price: 3000 }, { name: '2 bedrooms', price: 3999 }, { name: '3 bedrooms', price: 5200 }] },
        { details: { durationMin: 120, highlights: ['Cleaner brings supplies'] }, name: 'Kitchen cleaning', description: 'Degreasing of hob, chimney, tiles and cabinets.', price: 1800, image: u('1556911220-bff31c812dba') },
      ] },
      { category: 'Painting and tutoring', items: [
        { details: { durationMin: 60, highlights: ['Free colour and quantity estimate', 'Quote for the full job given on the visit'] }, name: 'Painter visit and estimate', description: 'A painter measures your rooms and gives a written quote.', price: 300, image: u('1562259949-e8e7689d7828') },
        { details: { durationMin: 60, highlights: ['Grades 1 to 10', 'Maths, science and English'] }, name: 'Home tutor, one hour', description: 'A qualified tutor comes to your home.', price: 700, image: u('1503676260728-1c00da094a0b'),
          variations: [{ name: 'Grades 1 to 5', price: 600 }, { name: 'Grades 6 to 10', price: 800 }] },
      ] },
    ],
  },
  {
    key: 'wholesale', name: 'Valley Wholesale Traders', module: 'wholesale', area: 'Kalimati', cover: u('1553413077-190dd305871c', 1200),
    prepMinutes: 60, minOrder: 5000, packagingFee: 0, everywhere: true,
    menu: [
      { category: 'Rice and staples', items: [
        { details: { minQty: 2, unit: '25 kg sack', highlights: ['Minimum 2 sacks', 'Delivered to your shop door'], specs: [{ label: 'Per kg', value: 'Rs 92' }] }, name: 'Jeera masino rice, 25 kg sack', description: 'Aged, fine-grain rice for shops and restaurants.', price: 2400, discount: 2300, image: u('1586201375761-83865001e31c'), stock: 200 },
        { details: { minQty: 1, unit: 'Carton of 12 x 1 litre', highlights: ['Sold by the carton'] }, name: 'Sunflower oil, carton of 12 x 1 L', description: 'Refined cooking oil in 1-litre pouches.', price: 3300, discount: 3150, image: u('1474979266404-7eaacbcd87c5'), stock: 120 },
      ] },
      { category: 'Shop supplies', items: [
        { details: { minQty: 1, unit: 'Carton of 30 packs', highlights: ['Chicken flavour', 'Sold by the carton'] }, name: 'Instant noodles, carton of 30', description: 'Best-selling instant noodles for retail.', price: 750, discount: 699, image: u('1612929633738-8fe44f7ec841'), stock: 300 },
        { details: { minQty: 5, unit: '1 kg pack', highlights: ['Minimum 5 packs', 'From Ilam estates'] }, name: 'CTC tea, 1 kg pack', description: 'Strong black tea for tea shops and hotels.', price: 650, image: u('1597318181409-cf64d0b5d8a2'), stock: 150 },
        { details: { minQty: 3, unit: 'Box of 24 bars', highlights: ['Minimum 3 boxes'] }, name: 'Bath soap, box of 24', description: 'Herbal bathing bars for resale.', price: 1100, image: u('1600857544200-b2f666a9a2ec'), stock: 80 },
      ] },
    ],
  },
];
