# SWADAQTA POS

A full-featured, single-page Point of Sale system for **SWADAQTA**, a Swahili hotel restaurant. Built with plain **HTML5 + Tailwind CSS + Vanilla JavaScript** — no build step, no framework, no backend. All data is stored in the browser's `localStorage`, so it runs perfectly as a static site (GitHub Pages, Netlify, or just opening `index.html` locally).

Currency is **KSh (Kenyan Shillings)** throughout — menu prices, order totals, reports, and receipts.

---

## ✨ Features

- **Role-based login** — Manager, Cashier, Waiter, each with a different set of permissions
- **Secure-ish local auth** — passwords are SHA-256 hashed before being stored in `localStorage` (never stored in plaintext); every user can change their own password from Settings
- **Dashboard** — today's revenue, orders served, active tables, pending deliveries, recent orders
- **Floor Plan / Tables** — 20 tables (configurable) with live status: Free, Occupied, Serving, Dirty
- **Menu** — 7 categories (Starters, Main Courses, Grills, Seafood, Vegetarian, Drinks, Desserts) pre-loaded with real Swahili-coast dishes (Nyama Choma, Pilau, Samaki wa Kupaka, Biryani, Mahamri, etc). Managers can add/edit/delete dishes.
- **Orders & Billing** — build an order for any table or a delivery, adjust quantities, add per-item notes, live VAT (18%) + Service Charge (10%) + Grand Total in KSh
- **Payments** — Cash, Card, or M-Pesa (with a simulated scannable QR code, drawn entirely client-side, no external calls); printable, professional receipt
- **Deliveries** — customer name/phone/address, item list, status flow Pending → Out for Delivery → Delivered
- **Expenses** — record supplier, utility and staff costs; managers get category summaries and full delete rights
- **Settings** — dark/light mode (persisted), change password, and (managers only) business settings, table count, VAT/service rates, and payment methods
- **Elegant Swahili-coast theme** — terracotta, sand, deep green and gold, with a kanga-cloth-inspired pattern strip as a signature detail
- **Mobile-friendly** — responsive sidebar, grid, and modals

---

## 🔐 Default Login Credentials

| Role     | Username  | Password       |
|----------|-----------|----------------|
| Manager  | `manager` | `swadaqta123`  |
| Cashier  | `cashier` | `swadaqta123`  |
| Waiter   | `waiter`  | `swadaqta123`  |

Each user can change their own password any time from **Settings → Change Password**. New passwords must be at least 6 characters.

### Role permissions

| Section              | Manager | Cashier | Waiter |
|-----------------------|:-------:|:-------:|:------:|
| Dashboard             | ✅      | ✅      | ✅     |
| Tables                | ✅      | ✅      | ✅     |
| Menu (view)           | ✅      | ✅      | ✅     |
| Menu (add/edit/delete)| ✅      | ❌      | ❌     |
| Orders & Billing      | ✅      | ✅      | ✅ (no payment)|
| Payments              | ✅      | ✅      | ❌     |
| Deliveries            | ✅      | ✅      | ❌     |
| Expenses (add)        | ✅      | ✅      | ❌     |
| Expenses (summary/delete)| ✅   | ❌      | ❌     |
| Settings (business)   | ✅      | ❌      | ❌     |

---

## 📂 Project Structure

```
swadaqta-pos/
├── index.html          # App shell: login screen + main layout
├── css/
│   └── styles.css      # Theme tokens, kanga-pattern, print styles, animations
├── js/
│   ├── data.js          # Seed data — EDIT HERE to change the menu, users, or business settings
│   ├── db.js             # localStorage wrapper + first-run initialization
│   ├── auth.js            # Login, session, password hashing/change
│   ├── utils.js            # Formatting helpers, toast notifications, fake-QR generator
│   └── app.js               # All routing + section rendering + business logic
└── README.md
```

---

## ✏️ Editing the Menu

Open `js/data.js` and edit the `MENU_SEED` array. Each dish just needs:

```js
{ id: "m064", name: "Kuku wa Kupaka", category: "Main Courses", price: 480, description: "Coconut-braised chicken." }
```

`id` must be unique. `category` must be one of the values in `MENU_CATEGORIES`. Prices are plain numbers in KSh.

> Note: `data.js` only seeds the menu **the first time** the app runs (i.e. when `localStorage` is empty). If you've already used the app in your browser, either clear your browser's local storage for the site, or use the in-app **Menu → Add/Edit/Delete** tools (Manager role) instead.

---

## 🚀 Running Locally

No build tools or servers required — just open the file:

```bash
# Option 1: double-click index.html, or
open index.html        # macOS
start index.html        # Windows
xdg-open index.html      # Linux
```

Or serve it locally (recommended, avoids some browsers' file:// restrictions):

```bash
cd swadaqta-pos
python3 -m http.server 8000
# then visit http://localhost:8000
```

---

## 🌍 Deploying to GitHub Pages

1. **Create a new GitHub repository** (e.g. `swadaqta-pos`) and push this project to it:

   ```bash
   cd swadaqta-pos
   git init
   git add .
   git commit -m "Initial commit: SWADAQTA POS"
   git branch -M main
   git remote add origin https://github.com/<your-username>/swadaqta-pos.git
   git push -u origin main
   ```

2. **Enable GitHub Pages:**
   - Go to your repository on GitHub → **Settings** → **Pages**
   - Under "Build and deployment", set **Source** to `Deploy from a branch`
   - Set **Branch** to `main` and folder to `/ (root)`
   - Click **Save**

3. **Visit your site** — GitHub will publish it at:

   ```
   https://<your-username>.github.io/swadaqta-pos/
   ```

   It can take a minute or two for the first deploy to go live.

That's it — no build step, no environment variables, no server. Every visitor's browser keeps its own local data (orders, menu edits, passwords, etc.), since everything is stored in `localStorage` on their device.

---

## ⚠️ Notes & Limitations

- This is a **client-only demo/small-business POS**. All data lives in each browser's `localStorage`, so it does **not** sync between devices or staff members — a phone at the counter and a tablet at the till each have their own separate data.
- The M-Pesa QR code is a **visual simulation** (drawn as an SVG grid client-side) for demo purposes — it is not a real, scannable payment code.
- Password hashing (SHA-256, client-side) is meant to avoid storing plaintext passwords in `localStorage`, but this is still a static site with no real backend authentication — don't use these demo credentials for anything sensitive.
- To reset the app entirely (fresh menu, fresh tables, fresh users), clear the site's local storage in your browser's DevTools (Application → Local Storage) or use a private/incognito window.

---

## 🎨 Design Notes

The palette draws from the Swahili coast: warm **terracotta** and **sand** for surfaces, **deep green** and **gold** for accents and emphasis — echoing kanga cloth, spice markets, and coastal architecture. Headings use **Fraunces**, a warm serif with real character; body text uses **Inter** for clarity; receipts and monetary figures use **JetBrains Mono** for a crisp, till-receipt feel. The repeating diagonal gold/terracotta strip on the login screen and receipts is a nod to the geometric borders found on traditional kanga textiles.

---

Asante sana, and karibu SWADAQTA! 🍽️
