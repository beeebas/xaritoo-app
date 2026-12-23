/** Starting list and message templates, from the Xaritoo advertising sales kit (December 2026). */
export const SEED_PROSPECTS: { company: string; sector: string; placement: string; website?: string; phone?: string; priority: 'High' | 'Medium' | 'Low'; notes?: string }[] = [
  { company: 'Tophimal Professional', sector: 'Hair care (own brand)', placement: 'Home page banner', website: 'tophimal.com.np', priority: 'High', notes: 'In-house brand: first banner to show other companies.' },
  { company: 'Karvannall', sector: 'Hair and skin care (own brand)', placement: 'Side tiles', website: 'karvannall.com', priority: 'High', notes: 'In-house brand.' },
  { company: 'Nepalirika Hotel', sector: 'Hotel, Biratchowk', placement: 'Sponsored store', website: 'nepalirika.com', phone: '+9779802761000', priority: 'High', notes: 'Already listed on Xaritoo.' },
  { company: 'Daju Bhai Collection', sector: 'Shoes and clothes, Biratchowk', placement: 'Sponsored store', phone: '+9779705974087', priority: 'High', notes: 'Already listed on Xaritoo.' },
  { company: 'AB collection', sector: 'Clothing, Biratchowk', placement: 'Sponsored store', phone: '+9779817013104', priority: 'High', notes: 'Already listed on Xaritoo.' },
  { company: 'eSewa', sector: 'Digital wallet', placement: 'Wide strip', website: 'esewa.com.np', priority: 'High', notes: 'Payment partner; cashback co-marketing.' },
  { company: 'Khalti', sector: 'Digital wallet', placement: 'Wide strip', website: 'khalti.com', priority: 'High', notes: 'Payment partner; first-payment offers.' },
  { company: 'Ncell', sector: 'Telecom', placement: 'Home page banner', website: 'ncell.axiata.com', priority: 'Medium' },
  { company: 'Nepal Telecom', sector: 'Telecom', placement: 'Home page banner', website: 'ntc.net.np', priority: 'Medium' },
  { company: 'Nabil Bank', sector: 'Bank', placement: 'Side tiles', website: 'nabilbank.com', priority: 'Medium' },
  { company: 'NIC Asia Bank', sector: 'Bank', placement: 'Side tiles', website: 'nicasiabank.com', priority: 'Medium' },
  { company: 'Global IME Bank', sector: 'Bank', placement: 'Side tiles', website: 'globalimebank.com', priority: 'Medium' },
  { company: 'Chaudhary Group (CG)', sector: 'FMCG', placement: 'Service spotlight', website: 'chaudharygroup.com', priority: 'Medium' },
  { company: 'Dabur Nepal', sector: 'FMCG', placement: 'Service spotlight', priority: 'Medium' },
  { company: 'Unilever Nepal', sector: 'FMCG', placement: 'Service spotlight', priority: 'Medium' },
  { company: 'Mamaearth (Nepal distributor)', sector: 'Skin care', placement: 'Sponsored store', priority: 'Medium', notes: 'Products listed in the Tophimal store. Ask for official product photos too.' },
  { company: 'Fairy Skin Nepal', sector: 'Skin care', placement: 'Service spotlight', priority: 'Medium', notes: 'Sunscreen listed. Ask for official product photos too.' },
  { company: 'Bhat-Bhateni Supermarket', sector: 'Supermarket', placement: 'Sponsored store', priority: 'Medium' },
];

export const SEED_TEMPLATES: { name: string; channel: 'email' | 'whatsapp'; subject?: string; body: string }[] = [
  { name: 'First email to a brand', channel: 'email', subject: 'Reach Koshi and Kathmandu shoppers on Xaritoo',
    body: 'Namaste {contact},\n\nI run Xaritoo (xaritoo.com), a Nepal app where people order food, groceries, beauty products, home services and hotel rooms in 9 cities.\n\nWe are opening a few ad placements to early partners, with 50% off the first month. For {company}, a {placement} would put your offers in front of people who are already buying.\n\nCould we talk for ten minutes this week? You can see the placements at xaritoo.com/advertise.\n\nThank you,\n{sender}' },
  { name: 'WhatsApp to a local business', channel: 'whatsapp',
    body: 'Namaste {contact} ji, Xaritoo bata {sender}. Tapaiko {company} lai Xaritoo ma Sponsored store banaera sabai bhanda mathi dekhauna sakinchha. Pahilo mahina 50% chhut. Ek patak kura garna milchha? xaritoo.com/advertise' },
  { name: 'Follow-up after a call', channel: 'email', subject: 'Your Xaritoo campaign plan',
    body: 'Namaste {contact},\n\nThank you for your time today. As discussed:\n- Placement: {placement}\n- Dates: [start] to [end]\n- Price: Rs [amount] (includes the launch offer)\n\nPlease send the banner image (1600 x 600 px) and the link people should open. We go live on [date] and send you views and clicks at the end.\n\n{sender}' },
  { name: 'Gentle reminder', channel: 'email', subject: 'Following up: Xaritoo for {company}',
    body: 'Namaste {contact},\n\nJust following up on my note about advertising {company} on Xaritoo. The launch offer (50% off the first month) is open until our first ten partners are booked.\n\nWould a short call this week work?\n\n{sender}' },
  { name: 'End-of-campaign report', channel: 'email', subject: 'Your Xaritoo campaign results',
    body: 'Namaste {contact},\n\nYour {placement} ran from [start] to [end].\nViews: [views]\nClicks: [clicks]\nClick rate: [rate]\n\nWould you like to continue next month? Returning advertisers keep 10% off.\n\n{sender}' },
];
