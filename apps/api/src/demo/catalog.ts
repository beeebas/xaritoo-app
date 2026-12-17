/**
 * Sample catalog used to preview Xaritoo before real businesses join.
 * Store names are invented. Photos are from Unsplash (free for commercial use, https://unsplash.com/license).
 * Prices are in rupees here and converted to paisa when loaded.
 */
const u = (id: string, w = 800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

export type DemoItem = {
  name: string; description: string; price: number; discount?: number; image?: string; isVeg?: boolean;
  variations?: { name: string; price: number }[]; addons?: { name: string; price: number }[]; stock?: number;
};
export type DemoStore = {
  key: string; name: string; module: 'food' | 'grocery' | 'ecommerce'; area: string; cover: string;
  prepMinutes: number; minOrder: number; packagingFee: number; everywhere: boolean;
  menu: { category: string; items: DemoItem[] }[];
};

export const DEMO_STORES: DemoStore[] = [
  {
    key: 'momo', name: 'Himalayan Momo Kitchen', module: 'food', area: 'Thamel', cover: u('1534422298391-e4f8c172dddb', 1200),
    prepMinutes: 20, minOrder: 200, packagingFee: 20, everywhere: true,
    menu: [
      { category: 'Steamed momo', items: [
        { name: 'Buff steamed momo', description: 'Ten hand-folded dumplings with tomato and sesame achar.', price: 220, image: u('1694923450868-b432a8ee52aa'), isVeg: false,
          variations: [{ name: 'Half plate (5)', price: 130 }, { name: 'Full plate (10)', price: 220 }] },
        { name: 'Chicken steamed momo', description: 'Juicy minced chicken with ginger, garlic and coriander.', price: 250, image: u('1783699373851-7dc900256c25'), isVeg: false,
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
        { name: 'Chicken Thakali set', description: 'Rice, black dal, chicken curry, gundruk, saag, aloo and three achars.', price: 550, image: u('1743674453123-93356ade2891'), isVeg: false },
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
        { name: 'Mixed vegetable basket, 3 kg', description: 'Seasonal tomatoes, potatoes, onions, cauliflower and greens.', price: 480, image: u('1597362925123-77861d3fbac7'), isVeg: true, stock: 40 },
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
        { name: 'Basmati rice, 5 kg', description: 'Long-grain aged rice.', price: 1150, isVeg: true, stock: 40 },
        { name: 'Musuro dal, 1 kg', description: 'Red lentils.', price: 210, isVeg: true, stock: 60 },
        { name: 'Sunflower oil, 1 L', description: 'Refined cooking oil.', price: 330, isVeg: true, stock: 50 },
        { name: 'Fresh milk, 1 L', description: 'Pasteurised full-cream milk.', price: 120, isVeg: true, stock: 80 },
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
        { name: 'Everyday white sneakers', description: 'Leather upper, cushioned sole.', price: 4500, discount: 3990, image: u('1600269452121-4f2416e55c28'), stock: 20,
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
        { name: 'Wireless over-ear headphones', description: 'Bluetooth 5.3, 40-hour battery, active noise cancelling.', price: 8500, discount: 7499, image: u('1618366712010-f4ae9c647dcb'), stock: 12 },
        { name: 'Studio headphones', description: 'Closed-back, 50 mm drivers, detachable cable.', price: 6200, image: u('1583394838336-acd977736f90'), stock: 8 },
        { name: 'Classic wired headphones', description: 'Warm sound with a 3.5 mm jack.', price: 2400, image: u('1484704849700-f032a568e944'), stock: 20 },
      ] },
      { category: 'Wearables', items: [
        { name: 'Fitness smartwatch', description: 'Heart rate, sleep tracking and 10-day battery.', price: 5500, discount: 4799, image: u('1579586337278-3befd40fd17a'), stock: 15 },
        { name: 'Sport smartwatch, black', description: 'Water resistant with GPS.', price: 7800, image: u('1624096104992-9b4fa3a279dd'), stock: 6 },
      ] },
    ],
  },
  {
    key: 'beauty', name: 'Glow Skin Studio', module: 'ecommerce', area: 'Labim Mall area', cover: u('1785581778868-79100f7fe56c', 1200),
    prepMinutes: 25, minOrder: 0, packagingFee: 0, everywhere: false,
    menu: [
      { category: 'Skincare', items: [
        { name: 'Vitamin C face serum, 30 ml', description: 'Brightening serum for daily use.', price: 1800, discount: 1550, image: u('1608571423902-eed4a5ad8108'), stock: 25 },
        { name: 'Daily body lotion, 200 ml', description: 'Fast-absorbing, for dry skin.', price: 950, image: u('1620916566398-39f1143ab7be'), stock: 40 },
        { name: 'Hydrating hand cream, 75 ml', description: 'Non-greasy with shea butter.', price: 650, image: u('1619451427882-6aaaded0cc61'), stock: 30 },
      ] },
      { category: 'Makeup', items: [
        { name: 'Everyday makeup kit', description: 'Foundation, blush, lip tint and brush.', price: 3200, discount: 2799, image: u('1583209814683-c023dd293cc6'), stock: 10 },
      ] },
    ],
  },
];
