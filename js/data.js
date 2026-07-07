/* ============================================================
   SWADAQTA POS — data.js
   Seed / default data used the very first time the app runs.
   Edit MENU_SEED below to add your own dishes — every item
   just needs: id, name, category, price (KSh), description.
   ============================================================ */

/* ---- Menu categories, in the order they should appear ---- */
const MENU_CATEGORIES = [
  "Starters",
  "Main Courses",
  "Grills",
  "Seafood",
  "Vegetarian",
  "Drinks",
  "Desserts",
];

/* ---- Default menu: real Swahili-coast dishes, priced in KSh ---- */
const MENU_SEED = [
  // Starters
  { id: "m001", name: "Sambusa za Nyama", category: "Starters", price: 150, description: "Crispy meat samosas with tamarind dip." },
  { id: "m002", name: "Bhajia", category: "Starters", price: 180, description: "Spiced potato slices fried in gram flour." },
  { id: "m003", name: "Mkate wa Mayai", category: "Starters", price: 220, description: "Zanzibar-style egg bread, pan-fried." },
  { id: "m004", name: "Kachumbari Salad", category: "Starters", price: 120, description: "Fresh tomato, onion & coriander salad." },

  // Main Courses
  { id: "m010", name: "Pilau ya Nyama", category: "Main Courses", price: 420, description: "Spiced beef pilau rice, coastal style." },
  { id: "m011", name: "Biryani ya Kuku", category: "Main Courses", price: 450, description: "Fragrant chicken biryani with hard-boiled egg." },
  { id: "m012", name: "Wali wa Nazi na Maharage", category: "Main Courses", price: 350, description: "Coconut rice served with red beans." },
  { id: "m013", name: "Ugali na Mboga", category: "Main Courses", price: 250, description: "Maize ugali with seasonal greens." },
  { id: "m014", name: "Mchuzi wa Kuku", category: "Main Courses", price: 400, description: "Coconut chicken curry, served with chapati." },

  // Grills
  { id: "m020", name: "Nyama Choma (Beef, 1kg)", category: "Grills", price: 1200, description: "Charcoal-grilled beef, served with kachumbari." },
  { id: "m021", name: "Nyama Choma (Goat, 1kg)", category: "Grills", price: 1400, description: "Charcoal-grilled goat, served with ugali." },
  { id: "m022", name: "Grilled Chicken (Half)", category: "Grills", price: 650, description: "Marinated half chicken, char-grilled." },
  { id: "m023", name: "Mishkaki ya Nyama", category: "Grills", price: 380, description: "Skewered marinated beef kebabs." },

  // Seafood
  { id: "m030", name: "Samaki wa Kupaka", category: "Seafood", price: 750, description: "Grilled fish in coconut-tamarind sauce." },
  { id: "m031", name: "Mkamba wa Kupaka", category: "Seafood", price: 1500, description: "Whole crab in coconut curry sauce." },
  { id: "m032", name: "Prawns Coconut Curry", category: "Seafood", price: 950, description: "Fresh prawns simmered in coconut sauce." },
  { id: "m033", name: "Samaki wa Kuchoma", category: "Seafood", price: 700, description: "Whole grilled tilapia, lemon & spice rub." },

  // Vegetarian
  { id: "m040", name: "Maharage ya Nazi", category: "Vegetarian", price: 280, description: "Red beans stewed in coconut milk." },
  { id: "m041", name: "Mboga za Majani", category: "Vegetarian", price: 220, description: "Sautéed seasonal greens with garlic." },
  { id: "m042", name: "Vegetable Biryani", category: "Vegetarian", price: 380, description: "Spiced rice with mixed vegetables." },
  { id: "m043", name: "Chapati (2 pcs)", category: "Vegetarian", price: 100, description: "Soft layered flatbread." },

  // Drinks
  { id: "m050", name: "Tangawizi (Ginger Tea)", category: "Drinks", price: 100, description: "Spiced Swahili ginger tea." },
  { id: "m051", name: "Fresh Passion Juice", category: "Drinks", price: 180, description: "Freshly squeezed passion fruit juice." },
  { id: "m052", name: "Dawa Cocktail (Non-Alcoholic)", category: "Drinks", price: 220, description: "Honey, lime & ginger cooler." },
  { id: "m053", name: "Soda", category: "Drinks", price: 100, description: "Coca-Cola, Fanta or Sprite, 300ml." },
  { id: "m054", name: "Tusker Lager", category: "Drinks", price: 300, description: "Kenya's classic lager, 500ml." },
  { id: "m055", name: "Coconut Water (Madafu)", category: "Drinks", price: 150, description: "Chilled fresh coconut, served whole." },

  // Desserts
  { id: "m060", name: "Mahamri", category: "Desserts", price: 120, description: "Coconut-cardamom fried dough, coastal classic." },
  { id: "m061", name: "Vitumbua", category: "Desserts", price: 130, description: "Rice & coconut mini pancakes." },
  { id: "m062", name: "Tropical Fruit Platter", category: "Desserts", price: 250, description: "Mango, pineapple, watermelon & papaya." },
  { id: "m063", name: "Halua", category: "Desserts", price: 150, description: "Zanzibar-style sweet, saffron & nuts." },
];

/* ---- Default users (username, role, plaintext used ONLY on first
   run to seed a hashed password — see auth.js) ---- */
const USERS_SEED = [
  { username: "manager", role: "manager", password: "swadaqta123", name: "Amina (Manager)" },
  { username: "cashier", role: "cashier", password: "swadaqta123", name: "Juma (Cashier)" },
  { username: "waiter", role: "waiter", password: "swadaqta123", name: "Fatuma (Waiter)" },
];

/* ---- Business / receipt settings ---- */
const SETTINGS_SEED = {
  businessName: "SWADAQTA",
  tagline: "Swahili Hotel & Restaurant",
  address: "Mama Ngina Drive, Mombasa, Kenya",
  phone: "+254 700 123 456",
  mpesaTill: "174379",
  vatRate: 0.18,        // 18% VAT
  serviceChargeRate: 0.10, // 10% Service charge
  theme: "light",       // "light" | "dark"
  paymentMethods: ["Cash", "Card", "M-Pesa"],
  tableCount: 20,
};
