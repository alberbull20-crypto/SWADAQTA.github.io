/* ============================================================
   SWADAQTA POS — db.js
   Thin wrapper around localStorage so the rest of the app never
   touches JSON.parse/stringify directly. Also seeds first-run data.
   ============================================================ */

const DB_KEYS = {
  users: "swadaqta_users",
  menu: "swadaqta_menu",
  tables: "swadaqta_tables",
  orders: "swadaqta_orders",
  deliveries: "swadaqta_deliveries",
  expenses: "swadaqta_expenses",
  settings: "swadaqta_settings",
  session: "swadaqta_session",
};

const DB = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.error("DB.get failed for", key, e);
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
  remove(key) {
    localStorage.removeItem(key);
  },
};

/* Simple, dependency-free hash used so passwords are never stored
   in plaintext in localStorage. This is a client-only demo app, so
   this is "good enough" obfuscation — real deployments should
   authenticate against a real backend.

   Prefers SHA-256 via the Web Crypto API. Some browsers (notably
   Firefox) only expose crypto.subtle on "secure contexts" — https
   or localhost — and disable it when a page is opened directly as
   a file:// URL. When that happens we transparently fall back to a
   deterministic non-cryptographic hash so login still works
   consistently, whether the app is opened by double-clicking
   index.html, served locally, or deployed to GitHub Pages. */
async function sha256(text) {
  if (window.crypto && window.crypto.subtle) {
    try {
      const enc = new TextEncoder().encode(text);
      const buf = await crypto.subtle.digest("SHA-256", enc);
      return "sha256:" + Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch (e) {
      console.warn("Web Crypto unavailable, using fallback hash:", e);
    }
  }
  return "fallback:" + fallbackHash(text);
}

/* Deterministic string hash (FNV/xxhash-inspired). Not
   cryptographically secure — only used when crypto.subtle can't run
   (e.g. a page opened via file:// in some browsers). */
function fallbackHash(text) {
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

/* Creates all default data the very first time the app is opened.
   Safe to call every load — it only fills in what's missing. */
async function initDatabase() {
  // Menu
  if (!DB.get(DB_KEYS.menu)) {
    DB.set(DB_KEYS.menu, MENU_SEED);
  }

  // Settings
  if (!DB.get(DB_KEYS.settings)) {
    DB.set(DB_KEYS.settings, SETTINGS_SEED);
  }

  // Tables (1..N, all "Free" to start)
  if (!DB.get(DB_KEYS.tables)) {
    const settings = DB.get(DB_KEYS.settings, SETTINGS_SEED);
    const tables = Array.from({ length: settings.tableCount }, (_, i) => ({
      id: i + 1,
      status: "Free", // Free | Occupied | Serving | Dirty
      orderId: null,
    }));
    DB.set(DB_KEYS.tables, tables);
  }

  // Orders / Deliveries / Expenses
  if (!DB.get(DB_KEYS.orders)) DB.set(DB_KEYS.orders, []);
  if (!DB.get(DB_KEYS.deliveries)) DB.set(DB_KEYS.deliveries, []);
  if (!DB.get(DB_KEYS.expenses)) DB.set(DB_KEYS.expenses, []);

  // Users — hash the seed passwords on first run only
  if (!DB.get(DB_KEYS.users)) {
    const hashedUsers = await Promise.all(
      USERS_SEED.map(async (u) => ({
        username: u.username,
        role: u.role,
        name: u.name,
        passwordHash: await sha256(u.password),
      }))
    );
    DB.set(DB_KEYS.users, hashedUsers);
  }
}
