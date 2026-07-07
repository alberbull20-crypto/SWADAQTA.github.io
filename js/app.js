/* ============================================================
   SWADAQTA POS — app.js
   App state, routing, and every section's render + interaction
   logic. Vanilla JS, no build step — open index.html and go.
   ============================================================ */

/* ---------------------------------------------------------
   1. DATA ACCESSORS — thin helpers over DB so the rest of the
   file reads like "getX() / saveX()" instead of raw localStorage.
   --------------------------------------------------------- */
const getMenu = () => DB.get(DB_KEYS.menu, []);
const saveMenu = (v) => DB.set(DB_KEYS.menu, v);
const getTables = () => DB.get(DB_KEYS.tables, []);
const saveTables = (v) => DB.set(DB_KEYS.tables, v);
const getOrders = () => DB.get(DB_KEYS.orders, []);
const saveOrders = (v) => DB.set(DB_KEYS.orders, v);
const getDeliveries = () => DB.get(DB_KEYS.deliveries, []);
const saveDeliveries = (v) => DB.set(DB_KEYS.deliveries, v);
const getExpenses = () => DB.get(DB_KEYS.expenses, []);
const saveExpenses = (v) => DB.set(DB_KEYS.expenses, v);
const getSettings = () => DB.get(DB_KEYS.settings, SETTINGS_SEED);
const saveSettings = (v) => DB.set(DB_KEYS.settings, v);

/* ---------------------------------------------------------
   2. APP STATE (in-memory, transient UI state only)
   --------------------------------------------------------- */
const State = {
  section: "dashboard",
  menuFilter: { category: "All", search: "" },
  orderDraft: null, // the order currently open in the order builder modal
};

/* Sidebar nav definition — icon, label, and which roles see it */
const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: "layout-dashboard", roles: ["manager", "cashier", "waiter"] },
  { key: "tables", label: "Floor Plan / Tables", icon: "grid-3x3", roles: ["manager", "cashier", "waiter"] },
  { key: "menu", label: "Menu", icon: "utensils-crossed", roles: ["manager", "cashier", "waiter"] },
  { key: "orders", label: "Orders & Billing", icon: "receipt", roles: ["manager", "cashier", "waiter"] },
  { key: "payments", label: "Payments", icon: "credit-card", roles: ["manager", "cashier"] },
  { key: "deliveries", label: "Deliveries", icon: "bike", roles: ["manager", "cashier"] },
  { key: "expenses", label: "Expenses", icon: "wallet", roles: ["manager", "cashier"] },
  { key: "settings", label: "Settings", icon: "settings", roles: ["manager", "cashier", "waiter"] },
];

function icons() { if (window.lucide) lucide.createIcons(); }

/* ---------------------------------------------------------
   3. BOOT
   --------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", async () => {
  try {
    await initDatabase();
  } catch (e) {
    // Never let a boot-time error strand the user on a dead page —
    // fall through so the login screen still wires up.
    console.error("initDatabase failed:", e);
  }
  applyTheme(getSettings().theme || "light");
  wireLoginScreen();

  const session = Auth.restoreSession();
  if (session) enterApp();
  icons();
});

function applyTheme(theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
}

/* ---- Login screen wiring ---- */
function wireLoginScreen() {
  let selectedRole = "manager";
  const roleBtns = document.querySelectorAll(".role-btn");
  roleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      roleBtns.forEach((b) => b.classList.remove("bg-terracotta", "text-white", "border-terracotta"));
      btn.classList.add("bg-terracotta", "text-white", "border-terracotta");
      selectedRole = btn.dataset.role;
    });
  });
  roleBtns[0].click(); // default select manager

  const resetBtn = document.getElementById("reset-demo-data");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (confirm("This clears all local SWADAQTA POS data (menu edits, orders, passwords) in this browser and restores the demo defaults. Continue?")) {
        Object.values(DB_KEYS).forEach((k) => DB.remove(k));
        location.reload();
      }
    });
  }

  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("login-username").value;
    const password = document.getElementById("login-password").value;
    const errEl = document.getElementById("login-error");
    errEl.classList.add("hidden");

    const result = await Auth.login(username, password, selectedRole);
    if (!result.ok) {
      errEl.textContent = result.message;
      errEl.classList.remove("hidden");
      return;
    }
    enterApp();
  });
}

function enterApp() {
  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("app").classList.remove("hidden");
  document.getElementById("topbar-username").textContent = Auth.currentUser.name || Auth.currentUser.username;
  document.getElementById("topbar-role").textContent = cap(Auth.currentUser.role);
  wireAppChrome();
  renderSidebar();
  navigateTo("dashboard");
}

function wireAppChrome() {
  document.getElementById("logout-btn").onclick = () => {
    Auth.logout();
    location.reload();
  };
  document.getElementById("dark-toggle-quick").onclick = () => {
    const s = getSettings();
    s.theme = s.theme === "dark" ? "light" : "dark";
    saveSettings(s);
    applyTheme(s.theme);
  };
  document.getElementById("sidebar-toggle").onclick = () => {
    document.getElementById("sidebar").classList.toggle("-translate-x-full");
    document.getElementById("sidebar-overlay").classList.toggle("hidden");
  };
  document.getElementById("sidebar-overlay").onclick = () => {
    document.getElementById("sidebar").classList.add("-translate-x-full");
    document.getElementById("sidebar-overlay").classList.add("hidden");
  };
}

function renderSidebar() {
  const role = Auth.currentUser.role;
  const nav = document.getElementById("sidebar-nav");
  nav.innerHTML = NAV_ITEMS.filter((i) => i.roles.includes(role))
    .map(
      (i) => `
      <button data-nav="${i.key}" class="nav-link w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-ink/80 hover:bg-ink/5 transition">
        <i data-lucide="${i.icon}" class="w-4 h-4 shrink-0"></i>${i.label}
      </button>`
    )
    .join("");
  nav.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.nav));
  });
  icons();
}

function navigateTo(section) {
  State.section = section;
  document.querySelectorAll(".nav-link").forEach((b) => b.classList.toggle("active", b.dataset.nav === section));
  document.getElementById("sidebar").classList.add("-translate-x-full");
  document.getElementById("sidebar-overlay").classList.add("hidden");

  const renderers = {
    dashboard: renderDashboard,
    tables: renderTables,
    menu: renderMenuSection,
    orders: renderOrdersSection,
    payments: renderPaymentsSection,
    deliveries: renderDeliveriesSection,
    expenses: renderExpensesSection,
    settings: renderSettingsSection,
  };
  (renderers[section] || renderDashboard)();
}

function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function setView(html) { document.getElementById("view").innerHTML = html; icons(); }
function pageHeader(title, subtitle, right = "") {
  return `<div class="flex flex-wrap items-center justify-between gap-3 mb-6">
    <div>
      <h2 class="font-display text-2xl md:text-3xl font-semibold text-charcoal dark:text-cream">${title}</h2>
      ${subtitle ? `<p class="text-sm text-ink/50 mt-1">${subtitle}</p>` : ""}
    </div>
    <div class="flex items-center gap-2">${right}</div>
  </div>`;
}

/* ---------------------------------------------------------
   4. DASHBOARD
   --------------------------------------------------------- */
function renderDashboard() {
  const orders = getOrders();
  const tables = getTables();
  const deliveries = getDeliveries();

  const todayPaid = orders.filter((o) => o.status === "paid" && isSameDay(o.paidAt));
  const revenueToday = todayPaid.reduce((s, o) => s + o.total, 0);
  const servedToday = orders.filter((o) => (o.status === "served" || o.status === "paid") && isSameDay(o.createdAt)).length;
  const activeTables = tables.filter((t) => t.status !== "Free").length;
  const pendingDeliveries = deliveries.filter((d) => d.status !== "Delivered").length;

  const recent = [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6);

  const cards = [
    { label: "Today's Revenue", value: formatKsh(revenueToday), icon: "banknote", tint: "bg-deepgreen text-cream" },
    { label: "Orders Served Today", value: servedToday, icon: "check-check", tint: "bg-terracotta text-cream" },
    { label: "Active Tables", value: `${activeTables} / ${tables.length}`, icon: "grid-3x3", tint: "bg-gold text-charcoal" },
    { label: "Pending Deliveries", value: pendingDeliveries, icon: "bike", tint: "bg-charcoal text-cream" },
  ];

  setView(`
    ${pageHeader("Dashboard", `Habari, ${escapeHtml(Auth.currentUser.name || Auth.currentUser.username)} — here's how today looks.`)}
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      ${cards.map((c) => `
        <div class="rounded-2xl p-5 bg-cream border border-ink/10 shadow-sm lift">
          <div class="w-10 h-10 rounded-xl ${c.tint} flex items-center justify-center mb-3"><i data-lucide="${c.icon}" class="w-5 h-5"></i></div>
          <p class="text-2xl font-display font-semibold">${c.value}</p>
          <p class="text-xs text-ink/50 mt-1">${c.label}</p>
        </div>`).join("")}
    </div>

    <div class="bg-cream border border-ink/10 rounded-2xl overflow-hidden">
      <div class="px-5 py-4 border-b border-ink/10 flex items-center justify-between">
        <h3 class="font-display text-lg font-semibold">Recent Orders</h3>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="text-left text-ink/50 border-b border-ink/10">
            <tr><th class="px-5 py-2 font-medium">Order</th><th class="px-5 py-2 font-medium">Type</th><th class="px-5 py-2 font-medium">Status</th><th class="px-5 py-2 font-medium text-right">Total</th><th class="px-5 py-2 font-medium">When</th></tr>
          </thead>
          <tbody>
          ${recent.length ? recent.map((o) => `
            <tr class="border-b border-ink/5 hover:bg-ink/5 cursor-pointer" onclick="openOrderModal('${o.id}')">
              <td class="px-5 py-2.5 font-medium">${o.type === "table" ? "Table " + o.tableId : "Delivery"}</td>
              <td class="px-5 py-2.5 text-ink/60">${cap(o.type)}</td>
              <td class="px-5 py-2.5">${statusBadge(o.status)}</td>
              <td class="px-5 py-2.5 text-right font-mono-data">${formatKsh(o.total)}</td>
              <td class="px-5 py-2.5 text-ink/50">${formatDateTime(o.createdAt)}</td>
            </tr>`).join("") : `<tr><td colspan="5" class="px-5 py-8 text-center text-ink/40">No orders yet — open a table to get started.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `);
}

function statusBadge(status) {
  const map = {
    open: "bg-amber-100 text-amber-800",
    served: "bg-blue-100 text-blue-800",
    paid: "bg-emerald-100 text-emerald-800",
    cancelled: "bg-red-100 text-red-700",
    Free: "bg-emerald-100 text-emerald-800",
    Occupied: "bg-terracotta/15 text-terracotta-dark",
    Serving: "bg-amber-100 text-amber-800",
    Dirty: "bg-zinc-200 text-zinc-700",
    Pending: "bg-amber-100 text-amber-800",
    "Out for Delivery": "bg-blue-100 text-blue-800",
    Delivered: "bg-emerald-100 text-emerald-800",
  };
  return `<span class="px-2 py-0.5 rounded-full text-xs font-medium ${map[status] || "bg-zinc-100 text-zinc-700"}">${status}</span>`;
}

/* ---------------------------------------------------------
   5. TABLES / FLOOR PLAN
   --------------------------------------------------------- */
function renderTables() {
  const tables = getTables();
  setView(`
    ${pageHeader("Floor Plan", "Tap a table to open or manage its order.")}
    <div class="flex items-center gap-4 mb-5 text-xs text-ink/60 flex-wrap">
      ${["Free", "Occupied", "Serving", "Dirty"].map((s) => `<span class="flex items-center gap-1.5">${statusBadge(s)}</span>`).join("")}
    </div>
    <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      ${tables.map((t) => tableCard(t)).join("")}
    </div>
  `);
}

function tableCard(t) {
  const colors = {
    Free: "border-emerald-300 bg-emerald-50",
    Occupied: "border-terracotta bg-terracotta/10",
    Serving: "border-amber-300 bg-amber-50",
    Dirty: "border-zinc-300 bg-zinc-100",
  };
  return `
    <div class="rounded-2xl border-2 ${colors[t.status]} p-4 text-center lift cursor-pointer" onclick="handleTableClick(${t.id})">
      <i data-lucide="utensils" class="w-6 h-6 mx-auto mb-2 text-ink/70"></i>
      <p class="font-display text-lg font-semibold">Table ${t.id}</p>
      <div class="mt-2">${statusBadge(t.status)}</div>
      ${t.status === "Dirty" ? `<button onclick="event.stopPropagation(); clearTable(${t.id})" class="mt-3 text-xs bg-deepgreen text-cream px-2 py-1 rounded-lg">Mark Clean</button>` : ""}
    </div>`;
}

function handleTableClick(tableId) {
  const tables = getTables();
  const table = tables.find((t) => t.id === tableId);
  if (table.status === "Dirty") { toast("This table needs cleaning first.", "info"); return; }

  if (table.status === "Free") {
    const order = createOrder({ type: "table", tableId });
    table.status = "Occupied";
    table.orderId = order.id;
    saveTables(tables);
    openOrderModal(order.id);
  } else {
    openOrderModal(table.orderId);
  }
}

function clearTable(tableId) {
  const tables = getTables();
  const table = tables.find((t) => t.id === tableId);
  table.status = "Free";
  table.orderId = null;
  saveTables(tables);
  toast(`Table ${tableId} is ready for new guests.`);
  renderTables();
}

/* ---------------------------------------------------------
   6. MENU
   --------------------------------------------------------- */
function renderMenuSection() {
  const canEdit = Auth.hasRole("manager");
  setView(`
    ${pageHeader("Menu", "Starters to desserts — everything SWADAQTA serves.", canEdit ? `
      <button onclick="openMenuItemModal()" class="flex items-center gap-1.5 bg-terracotta text-white px-3 py-2 rounded-lg text-sm font-semibold hover:bg-terracotta-dark">
        <i data-lucide="plus" class="w-4 h-4"></i> Add Item</button>` : "")}

    <div class="flex flex-col sm:flex-row gap-3 mb-5">
      <div class="relative flex-1">
        <i data-lucide="search" class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink/40"></i>
        <input id="menu-search" placeholder="Search dishes..." value="${escapeHtml(State.menuFilter.search)}"
          class="w-full pl-9 pr-3 py-2 rounded-lg border border-ink/15 bg-cream focus:outline-none focus:ring-2 focus:ring-terracotta text-sm" />
      </div>
      <select id="menu-category" class="px-3 py-2 rounded-lg border border-ink/15 bg-cream text-sm">
        <option value="All">All Categories</option>
        ${MENU_CATEGORIES.map((c) => `<option value="${c}" ${State.menuFilter.category === c ? "selected" : ""}>${c}</option>`).join("")}
      </select>
    </div>

    <div id="menu-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4"></div>
  `);
  document.getElementById("menu-search").oninput = debounce((e) => { State.menuFilter.search = e.target.value; renderMenuGrid(); }, 200);
  document.getElementById("menu-category").onchange = (e) => { State.menuFilter.category = e.target.value; renderMenuGrid(); };
  renderMenuGrid();
}

function renderMenuGrid() {
  const canEdit = Auth.hasRole("manager");
  const { category, search } = State.menuFilter;
  const items = getMenu().filter((i) =>
    (category === "All" || i.category === category) &&
    (!search || i.name.toLowerCase().includes(search.toLowerCase()))
  );
  const grid = document.getElementById("menu-grid");
  grid.innerHTML = items.length ? items.map((i) => `
    <div class="bg-cream border border-ink/10 rounded-2xl p-4 lift">
      <div class="flex items-start justify-between gap-2">
        <div>
          <span class="text-[10px] uppercase tracking-wide text-terracotta font-semibold">${i.category}</span>
          <h4 class="font-display text-lg font-semibold leading-snug mt-0.5">${escapeHtml(i.name)}</h4>
        </div>
        <span class="font-mono-data font-semibold text-deepgreen dark:text-gold whitespace-nowrap">${formatKsh(i.price)}</span>
      </div>
      <p class="text-sm text-ink/60 mt-2">${escapeHtml(i.description || "")}</p>
      ${canEdit ? `
        <div class="flex gap-2 mt-3">
          <button onclick="openMenuItemModal('${i.id}')" class="text-xs px-2.5 py-1.5 rounded-lg bg-ink/5 hover:bg-ink/10 flex items-center gap-1"><i data-lucide="pencil" class="w-3 h-3"></i>Edit</button>
          <button onclick="deleteMenuItem('${i.id}')" class="text-xs px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 flex items-center gap-1"><i data-lucide="trash-2" class="w-3 h-3"></i>Delete</button>
        </div>` : ""}
    </div>`).join("") : `<p class="text-ink/40 text-sm col-span-full text-center py-10">No dishes match your search.</p>`;
  icons();
}

function openMenuItemModal(id) {
  const item = id ? getMenu().find((m) => m.id === id) : null;
  openModal(`
    <form id="menu-item-form" class="space-y-3">
      <h3 class="font-display text-xl font-semibold mb-1">${item ? "Edit Dish" : "Add Dish"}</h3>
      <div>
        <label class="text-xs font-medium text-ink/60">Name</label>
        <input name="name" required value="${item ? escapeHtml(item.name) : ""}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="text-xs font-medium text-ink/60">Category</label>
          <select name="category" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40">
            ${MENU_CATEGORIES.map((c) => `<option value="${c}" ${item && item.category === c ? "selected" : ""}>${c}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="text-xs font-medium text-ink/60">Price (KSh)</label>
          <input name="price" type="number" min="0" step="1" required value="${item ? item.price : ""}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40" />
        </div>
      </div>
      <div>
        <label class="text-xs font-medium text-ink/60">Description</label>
        <textarea name="description" rows="2" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40">${item ? escapeHtml(item.description || "") : ""}</textarea>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-lg text-sm font-medium hover:bg-ink/5">Cancel</button>
        <button type="submit" class="px-4 py-2 rounded-lg text-sm font-semibold bg-terracotta text-white hover:bg-terracotta-dark">Save Dish</button>
      </div>
    </form>
  `);
  document.getElementById("menu-item-form").onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const menu = getMenu();
    if (item) {
      Object.assign(item, {
        name: fd.get("name"), category: fd.get("category"),
        price: Number(fd.get("price")), description: fd.get("description"),
      });
    } else {
      menu.push({
        id: uid("m"), name: fd.get("name"), category: fd.get("category"),
        price: Number(fd.get("price")), description: fd.get("description"),
      });
    }
    saveMenu(menu);
    closeModal();
    toast("Dish saved.");
    renderMenuSection();
  };
}

function deleteMenuItem(id) {
  confirmAction(`Remove this dish from the menu?`, () => {
    saveMenu(getMenu().filter((m) => m.id !== id));
    renderMenuSection();
    toast("Dish removed.");
  });
}

/* ---------------------------------------------------------
   7. ORDERS & BILLING
   --------------------------------------------------------- */
function createOrder({ type, tableId = null }) {
  const orders = getOrders();
  const order = {
    id: uid("ord"), type, tableId, items: [], status: "open",
    createdAt: new Date().toISOString(), servedAt: null, paidAt: null,
    paymentMethod: null, subtotal: 0, vat: 0, service: 0, total: 0,
    createdBy: Auth.currentUser.username,
    customer: type === "delivery" ? { name: "", phone: "", address: "" } : null,
  };
  orders.push(order);
  saveOrders(orders);
  return order;
}

function recalcOrder(order) {
  const settings = getSettings();
  order.subtotal = order.items.reduce((s, i) => s + i.price * i.qty, 0);
  order.vat = order.subtotal * settings.vatRate;
  order.service = order.subtotal * settings.serviceChargeRate;
  order.total = order.subtotal + order.vat + order.service;
}

function renderOrdersSection() {
  const canManage = Auth.hasRole("manager", "cashier");
  const orders = getOrders().filter((o) => o.status !== "cancelled");
  const open = orders.filter((o) => o.status === "open" || o.status === "served").sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const closed = orders.filter((o) => o.status === "paid").sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt)).slice(0, 10);

  setView(`
    ${pageHeader("Orders & Billing", "Live orders across tables and deliveries.", canManage ? `
      <button onclick="startNewDelivery()" class="flex items-center gap-1.5 bg-deepgreen text-cream px-3 py-2 rounded-lg text-sm font-semibold hover:opacity-90">
        <i data-lucide="bike" class="w-4 h-4"></i> New Delivery Order</button>` : "")}

    <h3 class="font-display text-lg font-semibold mb-3">Open Orders</h3>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
      ${open.length ? open.map(orderCard).join("") : `<p class="text-ink/40 text-sm col-span-full py-6 text-center">No open orders — tap a table to start one.</p>`}
    </div>

    <h3 class="font-display text-lg font-semibold mb-3">Recently Paid</h3>
    <div class="bg-cream border border-ink/10 rounded-2xl overflow-hidden">
      <table class="w-full text-sm">
        <thead class="text-left text-ink/50 border-b border-ink/10"><tr><th class="px-5 py-2">Order</th><th class="px-5 py-2">Method</th><th class="px-5 py-2 text-right">Total</th><th class="px-5 py-2">Paid</th></tr></thead>
        <tbody>
        ${closed.length ? closed.map((o) => `
          <tr class="border-b border-ink/5 hover:bg-ink/5 cursor-pointer" onclick="showReceipt('${o.id}')">
            <td class="px-5 py-2.5 font-medium">${o.type === "table" ? "Table " + o.tableId : "Delivery — " + escapeHtml(o.customer?.name || "")}</td>
            <td class="px-5 py-2.5">${o.paymentMethod || "—"}</td>
            <td class="px-5 py-2.5 text-right font-mono-data">${formatKsh(o.total)}</td>
            <td class="px-5 py-2.5 text-ink/50">${formatDateTime(o.paidAt)}</td>
          </tr>`).join("") : `<tr><td colspan="4" class="px-5 py-6 text-center text-ink/40">No completed orders yet.</td></tr>`}
        </tbody>
      </table>
    </div>
  `);
}

function orderCard(o) {
  return `
    <div class="bg-cream border border-ink/10 rounded-2xl p-4 lift cursor-pointer" onclick="openOrderModal('${o.id}')">
      <div class="flex items-center justify-between">
        <h4 class="font-display font-semibold">${o.type === "table" ? "Table " + o.tableId : "Delivery"}</h4>
        ${statusBadge(o.status)}
      </div>
      <p class="text-xs text-ink/50 mt-1">${o.items.length} item${o.items.length === 1 ? "" : "s"} · ${formatDateTime(o.createdAt)}</p>
      ${o.type === "delivery" ? `<p class="text-xs text-ink/60 mt-1">${escapeHtml(o.customer?.name || "No name yet")}</p>` : ""}
      <p class="font-mono-data font-semibold mt-2">${formatKsh(o.total)}</p>
    </div>`;
}

function startNewDelivery() {
  const order = createOrder({ type: "delivery" });
  const deliveries = getDeliveries();
  deliveries.push({ id: uid("dlv"), orderId: order.id, status: "Pending", createdAt: order.createdAt });
  saveDeliveries(deliveries);
  openOrderModal(order.id);
}

/* ---- Order Builder Modal (shared by table + delivery orders) ---- */
function openOrderModal(orderId) {
  const order = getOrders().find((o) => o.id === orderId);
  if (!order) return;
  State.orderDraft = orderId;
  const role = Auth.currentUser.role;
  const readOnly = order.status === "paid" || order.status === "cancelled";

  openModal(`
    <div class="flex flex-col lg:flex-row gap-5 max-h-[80vh]">
      <!-- Menu picker -->
      <div class="lg:w-3/5 flex flex-col min-h-0">
        <h3 class="font-display text-xl font-semibold mb-2">${order.type === "table" ? "Table " + order.tableId : "Delivery Order"}</h3>
        ${order.type === "delivery" ? deliveryFieldsHtml(order, readOnly) : ""}
        <div class="flex gap-2 overflow-x-auto pb-2 mb-2">
          ${["All", ...MENU_CATEGORIES].map((c) => `<button data-cat="${c}" class="cat-chip shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border border-ink/15 ${c === "All" ? "bg-terracotta text-white border-terracotta" : ""}">${c}</button>`).join("")}
        </div>
        <input id="order-menu-search" placeholder="Search dishes..." class="mb-2 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" />
        <div id="order-menu-list" class="grid grid-cols-2 gap-2 overflow-y-auto pr-1 flex-1"></div>
      </div>

      <!-- Cart -->
      <div class="lg:w-2/5 flex flex-col border-t lg:border-t-0 lg:border-l border-ink/10 pt-4 lg:pt-0 lg:pl-5 min-h-0">
        <div id="order-cart-list" class="space-y-2 overflow-y-auto flex-1 pr-1"></div>
        <div class="border-t border-ink/10 mt-3 pt-3 space-y-1 text-sm">
          <div class="flex justify-between text-ink/60"><span>Subtotal</span><span id="ord-subtotal" class="font-mono-data"></span></div>
          <div class="flex justify-between text-ink/60"><span>VAT (${(getSettings().vatRate * 100).toFixed(0)}%)</span><span id="ord-vat" class="font-mono-data"></span></div>
          <div class="flex justify-between text-ink/60"><span>Service (${(getSettings().serviceChargeRate * 100).toFixed(0)}%)</span><span id="ord-service" class="font-mono-data"></span></div>
          <div class="flex justify-between text-base font-semibold pt-1 border-t border-ink/10 mt-1"><span>Total</span><span id="ord-total" class="font-mono-data text-deepgreen dark:text-gold"></span></div>
        </div>
        <div id="order-actions" class="flex flex-wrap gap-2 mt-4"></div>
      </div>
    </div>
  `, { size: "xl" });

  wireOrderMenuPicker(readOnly);
  renderOrderCart();
  renderOrderActions();
}

function deliveryFieldsHtml(order, readOnly) {
  const c = order.customer || {};
  return `
    <div class="grid grid-cols-2 gap-2 mb-3">
      <input ${readOnly ? "disabled" : ""} id="dlv-name" placeholder="Customer name" value="${escapeHtml(c.name || "")}" class="px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm col-span-2" />
      <input ${readOnly ? "disabled" : ""} id="dlv-phone" placeholder="Phone number" value="${escapeHtml(c.phone || "")}" class="px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" />
      <input ${readOnly ? "disabled" : ""} id="dlv-address" placeholder="Delivery address" value="${escapeHtml(c.address || "")}" class="px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" />
    </div>`;
}

function wireOrderMenuPicker(readOnly) {
  let cat = "All", search = "";
  const renderList = () => {
    const items = getMenu().filter((i) => (cat === "All" || i.category === cat) && (!search || i.name.toLowerCase().includes(search.toLowerCase())));
    document.getElementById("order-menu-list").innerHTML = items.map((i) => `
      <button ${readOnly ? "disabled" : ""} onclick="addItemToOrder('${i.id}')" class="text-left p-2.5 rounded-xl border border-ink/10 hover:border-terracotta hover:bg-terracotta/5 transition disabled:opacity-40 disabled:pointer-events-none">
        <p class="text-sm font-medium leading-snug">${escapeHtml(i.name)}</p>
        <p class="text-xs font-mono-data text-deepgreen dark:text-gold mt-1">${formatKsh(i.price)}</p>
      </button>`).join("") || `<p class="text-sm text-ink/40 col-span-2 text-center py-6">No dishes found.</p>`;
  };
  document.querySelectorAll(".cat-chip").forEach((chip) => {
    chip.onclick = () => {
      cat = chip.dataset.cat;
      document.querySelectorAll(".cat-chip").forEach((c) => c.classList.remove("bg-terracotta", "text-white", "border-terracotta"));
      chip.classList.add("bg-terracotta", "text-white", "border-terracotta");
      renderList();
    };
  });
  document.getElementById("order-menu-search").oninput = debounce((e) => { search = e.target.value; renderList(); }, 150);
  renderList();

  if (order().type === "delivery") {
    ["dlv-name", "dlv-phone", "dlv-address"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.oninput = () => {
        const o = order();
        o.customer = {
          name: document.getElementById("dlv-name").value,
          phone: document.getElementById("dlv-phone").value,
          address: document.getElementById("dlv-address").value,
        };
        persistOrder(o);
        syncDeliveryRecord(o);
      };
    });
  }
}

function order() { return getOrders().find((o) => o.id === State.orderDraft); }
function persistOrder(o) {
  const orders = getOrders();
  const idx = orders.findIndex((x) => x.id === o.id);
  orders[idx] = o;
  saveOrders(orders);
}
function syncDeliveryRecord(o) {
  const deliveries = getDeliveries();
  const d = deliveries.find((x) => x.orderId === o.id);
  if (d) saveDeliveries(deliveries);
}

function addItemToOrder(menuId) {
  const o = order();
  if (o.status === "paid" || o.status === "cancelled") return;
  const item = getMenu().find((m) => m.id === menuId);
  const existing = o.items.find((i) => i.menuId === menuId && !i.note);
  if (existing) existing.qty += 1;
  else o.items.push({ id: uid("it"), menuId: item.id, name: item.name, price: item.price, qty: 1, note: "" });
  recalcOrder(o);
  persistOrder(o);
  renderOrderCart();
  renderOrderActions();
}

function changeItemQty(itemId, delta) {
  const o = order();
  const item = o.items.find((i) => i.id === itemId);
  item.qty += delta;
  if (item.qty <= 0) o.items = o.items.filter((i) => i.id !== itemId);
  recalcOrder(o);
  persistOrder(o);
  renderOrderCart();
  renderOrderActions();
}

function setItemNote(itemId, note) {
  const o = order();
  o.items.find((i) => i.id === itemId).note = note;
  persistOrder(o);
}

function renderOrderCart() {
  const o = order();
  const readOnly = o.status === "paid" || o.status === "cancelled";
  const list = document.getElementById("order-cart-list");
  list.innerHTML = o.items.length ? o.items.map((i) => `
    <div class="border border-ink/10 rounded-xl p-2.5">
      <div class="flex items-center justify-between gap-2">
        <p class="text-sm font-medium">${escapeHtml(i.name)}</p>
        <p class="text-sm font-mono-data">${formatKsh(i.price * i.qty)}</p>
      </div>
      <div class="flex items-center justify-between mt-1.5">
        <div class="flex items-center gap-2">
          <button ${readOnly ? "disabled" : ""} onclick="changeItemQty('${i.id}', -1)" class="w-6 h-6 rounded-full bg-ink/10 hover:bg-ink/20 text-sm disabled:opacity-30">−</button>
          <span class="text-sm w-5 text-center">${i.qty}</span>
          <button ${readOnly ? "disabled" : ""} onclick="changeItemQty('${i.id}', 1)" class="w-6 h-6 rounded-full bg-ink/10 hover:bg-ink/20 text-sm disabled:opacity-30">+</button>
        </div>
        <input ${readOnly ? "disabled" : ""} placeholder="Note (e.g. no chili)" value="${escapeHtml(i.note || "")}" onchange="setItemNote('${i.id}', this.value)" class="text-xs px-2 py-1 rounded-lg border border-ink/10 bg-white/60 dark:bg-charcoal/30 w-36" />
      </div>
    </div>`).join("") : `<p class="text-sm text-ink/40 text-center py-8">Cart is empty — add dishes from the left.</p>`;

  document.getElementById("ord-subtotal").textContent = formatKsh(o.subtotal);
  document.getElementById("ord-vat").textContent = formatKsh(o.vat);
  document.getElementById("ord-service").textContent = formatKsh(o.service);
  document.getElementById("ord-total").textContent = formatKsh(o.total);
}

function renderOrderActions() {
  const o = order();
  const role = Auth.currentUser.role;
  const actions = document.getElementById("order-actions");
  let btns = "";

  if (o.status === "open" || o.status === "served") {
    if (role === "waiter" || role === "manager" || role === "cashier") {
      btns += `<button onclick="saveAndClose()" class="px-3 py-2 rounded-lg text-sm font-medium bg-ink/5 hover:bg-ink/10">Save</button>`;
    }
    if (o.status === "open" && o.items.length > 0) {
      btns += `<button onclick="markServed()" class="px-3 py-2 rounded-lg text-sm font-medium bg-amber-500/90 text-white hover:bg-amber-600">Mark Served</button>`;
    }
    if (Auth.hasRole("manager", "cashier") && o.items.length > 0) {
      btns += `<button onclick="goToPayment()" class="px-3 py-2 rounded-lg text-sm font-semibold bg-deepgreen text-cream hover:opacity-90">Send to Payment</button>`;
    }
    if (Auth.hasRole("manager", "cashier")) {
      btns += `<button onclick="cancelOrder()" class="px-3 py-2 rounded-lg text-sm font-medium bg-red-50 text-red-700 hover:bg-red-100">Cancel Order</button>`;
    }
  } else if (o.status === "paid") {
    btns += `<button onclick="showReceipt('${o.id}')" class="px-3 py-2 rounded-lg text-sm font-semibold bg-deepgreen text-cream hover:opacity-90">View Receipt</button>`;
  }
  btns += `<button onclick="closeModal()" class="px-3 py-2 rounded-lg text-sm font-medium hover:bg-ink/5 ml-auto">Close</button>`;
  actions.innerHTML = btns;
}

function saveAndClose() { toast("Order saved."); closeModal(); refreshCurrentSection(); }

function markServed() {
  const o = order();
  o.status = "served";
  o.servedAt = new Date().toISOString();
  persistOrder(o);
  if (o.type === "table") {
    const tables = getTables();
    const t = tables.find((x) => x.id === o.tableId);
    t.status = "Serving";
    saveTables(tables);
  }
  toast("Order marked as served.");
  renderOrderActions();
  refreshCurrentSection();
}

function goToPayment() {
  closeModal();
  navigateTo("payments");
  setTimeout(() => openPaymentModal(State.orderDraft), 50);
}

function cancelOrder() {
  confirmAction("Cancel this order? This cannot be undone.", () => {
    const o = order();
    o.status = "cancelled";
    persistOrder(o);
    if (o.type === "table") {
      const tables = getTables();
      const t = tables.find((x) => x.id === o.tableId);
      t.status = "Free"; t.orderId = null;
      saveTables(tables);
    }
    if (o.type === "delivery") {
      const deliveries = getDeliveries().filter((d) => d.orderId !== o.id);
      saveDeliveries(deliveries);
    }
    closeModal();
    toast("Order cancelled.", "info");
    refreshCurrentSection();
  });
}

function refreshCurrentSection() {
  const renderers = {
    dashboard: renderDashboard, tables: renderTables, menu: renderMenuSection,
    orders: renderOrdersSection, payments: renderPaymentsSection,
    deliveries: renderDeliveriesSection, expenses: renderExpensesSection, settings: renderSettingsSection,
  };
  (renderers[State.section] || renderDashboard)();
}

/* ---------------------------------------------------------
   8. PAYMENTS
   --------------------------------------------------------- */
function renderPaymentsSection() {
  const unpaid = getOrders().filter((o) => (o.status === "served" || o.status === "open") && o.items.length > 0)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  setView(`
    ${pageHeader("Payments", "Settle bills — cash, card, or M-Pesa.")}
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      ${unpaid.length ? unpaid.map((o) => `
        <div class="bg-cream border border-ink/10 rounded-2xl p-4 lift">
          <div class="flex items-center justify-between">
            <h4 class="font-display font-semibold">${o.type === "table" ? "Table " + o.tableId : "Delivery — " + escapeHtml(o.customer?.name || "Guest")}</h4>
            ${statusBadge(o.status)}
          </div>
          <p class="text-xs text-ink/50 mt-1">${o.items.length} item${o.items.length === 1 ? "" : "s"}</p>
          <p class="font-mono-data font-semibold text-lg mt-2">${formatKsh(o.total)}</p>
          <button onclick="openPaymentModal('${o.id}')" class="mt-3 w-full bg-terracotta text-white py-2 rounded-lg text-sm font-semibold hover:bg-terracotta-dark">Take Payment</button>
        </div>`).join("") : `<p class="text-ink/40 text-sm col-span-full text-center py-10">No bills awaiting payment.</p>`}
    </div>
  `);
}

function openPaymentModal(orderId) {
  const o = getOrders().find((x) => x.id === orderId);
  const settings = getSettings();
  openModal(`
    <h3 class="font-display text-xl font-semibold mb-1">Take Payment</h3>
    <p class="text-sm text-ink/50 mb-4">${o.type === "table" ? "Table " + o.tableId : "Delivery — " + escapeHtml(o.customer?.name || "Guest")}</p>
    <div class="bg-ink/5 rounded-xl p-4 mb-4 text-center">
      <p class="text-xs text-ink/50">Amount Due</p>
      <p class="font-display text-3xl font-semibold text-deepgreen dark:text-gold">${formatKsh(o.total)}</p>
    </div>
    <div class="grid grid-cols-3 gap-2 mb-4" id="pay-method-select">
      ${settings.paymentMethods.map((m) => `
        <button data-method="${m}" class="pay-method-btn border-2 border-ink/10 rounded-xl py-3 text-sm font-medium hover:border-terracotta flex flex-col items-center gap-1">
          <i data-lucide="${m === "Cash" ? "banknote" : m === "Card" ? "credit-card" : "smartphone"}" class="w-5 h-5"></i>${m}
        </button>`).join("")}
    </div>
    <div id="pay-method-detail"></div>
    <div class="flex justify-end gap-2 mt-4">
      <button onclick="closeModal()" class="px-4 py-2 rounded-lg text-sm font-medium hover:bg-ink/5">Cancel</button>
      <button id="confirm-pay-btn" disabled onclick="confirmPayment('${o.id}')" class="px-4 py-2 rounded-lg text-sm font-semibold bg-deepgreen text-cream hover:opacity-90 disabled:opacity-40 disabled:pointer-events-none">Confirm Payment</button>
    </div>
  `);
  icons();
  let selected = null;
  document.querySelectorAll(".pay-method-btn").forEach((btn) => {
    btn.onclick = () => {
      selected = btn.dataset.method;
      document.querySelectorAll(".pay-method-btn").forEach((b) => b.classList.remove("border-terracotta", "bg-terracotta/5"));
      btn.classList.add("border-terracotta", "bg-terracotta/5");
      document.getElementById("confirm-pay-btn").disabled = false;
      const detail = document.getElementById("pay-method-detail");
      if (selected === "M-Pesa") {
        const payload = `MPESA|TILL:${settings.mpesaTill}|AMT:${o.total.toFixed(2)}|REF:${o.id}`;
        detail.innerHTML = `
          <div class="flex flex-col items-center gap-2 bg-ink/5 rounded-xl p-4">
            <p class="text-xs text-ink/60">Scan to pay via M-Pesa (simulation)</p>
            ${renderFakeQR(payload, 160)}
            <p class="text-xs text-ink/50">Till Number: <span class="font-mono-data">${settings.mpesaTill}</span></p>
          </div>`;
      } else {
        detail.innerHTML = "";
      }
    };
  });
}

function confirmPayment(orderId) {
  const method = document.querySelector(".pay-method-btn.border-terracotta")?.dataset.method;
  const orders = getOrders();
  const o = orders.find((x) => x.id === orderId);
  o.status = "paid";
  o.paidAt = new Date().toISOString();
  o.paymentMethod = method;
  saveOrders(orders);

  if (o.type === "table") {
    const tables = getTables();
    const t = tables.find((x) => x.id === o.tableId);
    t.status = "Dirty"; // needs bussing before it can be reused
    saveTables(tables);
  }
  if (o.type === "delivery") {
    const deliveries = getDeliveries();
    const d = deliveries.find((x) => x.orderId === o.id);
    if (d && d.status === "Pending") d.status = "Pending"; // stays pending until dispatched
    saveDeliveries(deliveries);
  }
  toast("Payment received!");
  closeModal();
  showReceipt(orderId);
  refreshCurrentSection();
}

function showReceipt(orderId) {
  const o = getOrders().find((x) => x.id === orderId);
  const s = getSettings();
  openModal(`
    <div id="receipt-print" class="font-mono-data text-sm mx-auto max-w-xs">
      <div class="text-center mb-2">
        <p class="font-display text-lg font-bold">${escapeHtml(s.businessName)}</p>
        <p class="text-[11px]">${escapeHtml(s.tagline)}</p>
        <p class="text-[11px]">${escapeHtml(s.address)}</p>
        <p class="text-[11px]">${escapeHtml(s.phone)}</p>
      </div>
      <div class="kanga-strip my-2 no-print"></div>
      <hr class="border-dashed border-ink/40 my-2" />
      <p class="text-[11px]">Receipt: ${o.id}</p>
      <p class="text-[11px]">${o.type === "table" ? "Table: " + o.tableId : "Delivery: " + escapeHtml(o.customer?.name || "")}</p>
      <p class="text-[11px]">Date: ${formatDateTime(o.paidAt || o.createdAt)}</p>
      <p class="text-[11px]">Served by: ${escapeHtml(o.createdBy)}</p>
      <hr class="border-dashed border-ink/40 my-2" />
      ${o.items.map((i) => `
        <div class="flex justify-between text-[12px]">
          <span>${i.qty}x ${escapeHtml(i.name)}</span>
          <span>${formatKsh(i.price * i.qty)}</span>
        </div>`).join("")}
      <hr class="border-dashed border-ink/40 my-2" />
      <div class="flex justify-between text-[12px]"><span>Subtotal</span><span>${formatKsh(o.subtotal)}</span></div>
      <div class="flex justify-between text-[12px]"><span>VAT (${(s.vatRate * 100).toFixed(0)}%)</span><span>${formatKsh(o.vat)}</span></div>
      <div class="flex justify-between text-[12px]"><span>Service (${(s.serviceChargeRate * 100).toFixed(0)}%)</span><span>${formatKsh(o.service)}</span></div>
      <div class="flex justify-between text-[14px] font-bold pt-1 border-t border-ink/40 mt-1"><span>TOTAL</span><span>${formatKsh(o.total)}</span></div>
      <p class="text-[11px] mt-2">Payment: ${o.paymentMethod || "Pending"}</p>
      <hr class="border-dashed border-ink/40 my-2" />
      <p class="text-center text-[11px] mt-2">Asante sana! Karibu tena.</p>
      <p class="text-center text-[11px]">— SWADAQTA —</p>
    </div>
    <div class="flex justify-end gap-2 mt-4 no-print">
      <button onclick="closeModal()" class="px-4 py-2 rounded-lg text-sm font-medium hover:bg-ink/5">Close</button>
      <button onclick="window.print()" class="px-4 py-2 rounded-lg text-sm font-semibold bg-terracotta text-white hover:bg-terracotta-dark flex items-center gap-1.5"><i data-lucide="printer" class="w-4 h-4"></i>Print Receipt</button>
    </div>
  `);
  icons();
}

/* ---------------------------------------------------------
   9. DELIVERIES
   --------------------------------------------------------- */
function renderDeliveriesSection() {
  const deliveries = getDeliveries().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const orders = getOrders();
  const flow = ["Pending", "Out for Delivery", "Delivered"];

  setView(`
    ${pageHeader("Deliveries", "Track orders from kitchen to doorstep.", `
      <button onclick="startNewDelivery()" class="flex items-center gap-1.5 bg-deepgreen text-cream px-3 py-2 rounded-lg text-sm font-semibold hover:opacity-90">
        <i data-lucide="plus" class="w-4 h-4"></i> New Delivery</button>`)}
    <div class="bg-cream border border-ink/10 rounded-2xl overflow-hidden">
      <table class="w-full text-sm">
        <thead class="text-left text-ink/50 border-b border-ink/10">
          <tr><th class="px-5 py-2">Customer</th><th class="px-5 py-2">Phone</th><th class="px-5 py-2">Address</th><th class="px-5 py-2 text-right">Total</th><th class="px-5 py-2">Status</th><th class="px-5 py-2"></th></tr>
        </thead>
        <tbody>
        ${deliveries.length ? deliveries.map((d) => {
          const o = orders.find((x) => x.id === d.orderId);
          if (!o) return "";
          const nextIdx = flow.indexOf(d.status) + 1;
          return `
          <tr class="border-b border-ink/5">
            <td class="px-5 py-2.5 font-medium cursor-pointer" onclick="openOrderModal('${o.id}')">${escapeHtml(o.customer?.name || "—")}</td>
            <td class="px-5 py-2.5">${escapeHtml(o.customer?.phone || "—")}</td>
            <td class="px-5 py-2.5 text-ink/60">${escapeHtml(o.customer?.address || "—")}</td>
            <td class="px-5 py-2.5 text-right font-mono-data">${formatKsh(o.total)}</td>
            <td class="px-5 py-2.5">${statusBadge(d.status)}</td>
            <td class="px-5 py-2.5">
              ${nextIdx < flow.length ? `<button onclick="advanceDelivery('${d.id}')" class="text-xs px-2.5 py-1.5 rounded-lg bg-ink/5 hover:bg-ink/10">Mark ${flow[nextIdx]}</button>` : `<span class="text-xs text-emerald-700">Complete</span>`}
            </td>
          </tr>`;
        }).join("") : `<tr><td colspan="6" class="px-5 py-8 text-center text-ink/40">No deliveries yet.</td></tr>`}
        </tbody>
      </table>
    </div>
  `);
}

function advanceDelivery(deliveryId) {
  const flow = ["Pending", "Out for Delivery", "Delivered"];
  const deliveries = getDeliveries();
  const d = deliveries.find((x) => x.id === deliveryId);
  const next = flow[flow.indexOf(d.status) + 1];
  if (next) d.status = next;
  saveDeliveries(deliveries);
  toast(`Delivery marked as ${next}.`);
  renderDeliveriesSection();
}

/* ---------------------------------------------------------
   10. EXPENSES
   --------------------------------------------------------- */
const EXPENSE_CATEGORIES = ["Suppliers", "Utilities", "Staff Wages", "Maintenance", "Marketing", "Other"];

function renderExpensesSection() {
  const isManager = Auth.hasRole("manager");
  const expenses = getExpenses().sort((a, b) => new Date(b.date) - new Date(a.date));
  const totalThisMonth = expenses.filter((e) => new Date(e.date).getMonth() === new Date().getMonth())
    .reduce((s, e) => s + e.amount, 0);

  setView(`
    ${pageHeader("Expenses", "Track supplier bills, utilities, and staff costs.", `
      <button onclick="openExpenseModal()" class="flex items-center gap-1.5 bg-terracotta text-white px-3 py-2 rounded-lg text-sm font-semibold hover:bg-terracotta-dark">
        <i data-lucide="plus" class="w-4 h-4"></i> Add Expense</button>`)}

    ${isManager ? `
    <div class="grid sm:grid-cols-3 gap-4 mb-6">
      <div class="bg-cream border border-ink/10 rounded-2xl p-4">
        <p class="text-xs text-ink/50">This Month</p>
        <p class="font-display text-2xl font-semibold mt-1">${formatKsh(totalThisMonth)}</p>
      </div>
      ${EXPENSE_CATEGORIES.slice(0, 2).map((cat) => {
        const sum = expenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0);
        return `<div class="bg-cream border border-ink/10 rounded-2xl p-4"><p class="text-xs text-ink/50">${cat}</p><p class="font-display text-2xl font-semibold mt-1">${formatKsh(sum)}</p></div>`;
      }).join("")}
    </div>` : ""}

    <div class="bg-cream border border-ink/10 rounded-2xl overflow-hidden">
      <table class="w-full text-sm">
        <thead class="text-left text-ink/50 border-b border-ink/10"><tr><th class="px-5 py-2">Date</th><th class="px-5 py-2">Category</th><th class="px-5 py-2">Description</th><th class="px-5 py-2 text-right">Amount</th>${isManager ? '<th class="px-5 py-2"></th>' : ""}</tr></thead>
        <tbody>
        ${expenses.length ? expenses.map((e) => `
          <tr class="border-b border-ink/5">
            <td class="px-5 py-2.5 text-ink/60">${formatDateTime(e.date)}</td>
            <td class="px-5 py-2.5">${e.category}</td>
            <td class="px-5 py-2.5">${escapeHtml(e.description)}</td>
            <td class="px-5 py-2.5 text-right font-mono-data">${formatKsh(e.amount)}</td>
            ${isManager ? `<td class="px-5 py-2.5"><button onclick="deleteExpense('${e.id}')" class="text-xs text-red-700 hover:underline">Delete</button></td>` : ""}
          </tr>`).join("") : `<tr><td colspan="5" class="px-5 py-8 text-center text-ink/40">No expenses recorded yet.</td></tr>`}
        </tbody>
      </table>
    </div>
  `);
}

function openExpenseModal() {
  openModal(`
    <form id="expense-form" class="space-y-3">
      <h3 class="font-display text-xl font-semibold mb-1">Add Expense</h3>
      <div>
        <label class="text-xs font-medium text-ink/60">Category</label>
        <select name="category" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40">
          ${EXPENSE_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join("")}
        </select>
      </div>
      <div>
        <label class="text-xs font-medium text-ink/60">Description</label>
        <input name="description" required class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40" placeholder="e.g. Fresh fish delivery" />
      </div>
      <div>
        <label class="text-xs font-medium text-ink/60">Amount (KSh)</label>
        <input name="amount" type="number" min="0" step="1" required class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40" />
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-lg text-sm font-medium hover:bg-ink/5">Cancel</button>
        <button type="submit" class="px-4 py-2 rounded-lg text-sm font-semibold bg-terracotta text-white hover:bg-terracotta-dark">Save Expense</button>
      </div>
    </form>
  `);
  document.getElementById("expense-form").onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const expenses = getExpenses();
    expenses.push({
      id: uid("exp"), category: fd.get("category"), description: fd.get("description"),
      amount: Number(fd.get("amount")), date: new Date().toISOString(), recordedBy: Auth.currentUser.username,
    });
    saveExpenses(expenses);
    closeModal();
    toast("Expense recorded.");
    renderExpensesSection();
  };
}

function deleteExpense(id) {
  confirmAction("Delete this expense record?", () => {
    saveExpenses(getExpenses().filter((e) => e.id !== id));
    renderExpensesSection();
    toast("Expense deleted.", "info");
  });
}

/* ---------------------------------------------------------
   11. SETTINGS
   --------------------------------------------------------- */
function renderSettingsSection() {
  const s = getSettings();
  const isManager = Auth.hasRole("manager");

  setView(`
    ${pageHeader("Settings", "Preferences and account settings.")}
    <div class="grid lg:grid-cols-2 gap-5">

      <!-- Appearance -->
      <div class="bg-cream border border-ink/10 rounded-2xl p-5">
        <h3 class="font-display text-lg font-semibold mb-3">Appearance</h3>
        <div class="flex items-center justify-between">
          <p class="text-sm text-ink/60">Dark Mode</p>
          <button id="dark-toggle" class="w-12 h-7 rounded-full ${s.theme === "dark" ? "bg-deepgreen" : "bg-ink/20"} relative transition">
            <span class="absolute top-1 ${s.theme === "dark" ? "left-6" : "left-1"} w-5 h-5 bg-white rounded-full transition-all"></span>
          </button>
        </div>
      </div>

      <!-- Change password -->
      <div class="bg-cream border border-ink/10 rounded-2xl p-5">
        <h3 class="font-display text-lg font-semibold mb-3">Change Password</h3>
        <form id="pwd-form" class="space-y-2.5">
          <input type="password" name="oldPwd" placeholder="Current password" required class="w-full px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" />
          <input type="password" name="newPwd" placeholder="New password (min 6 chars)" required class="w-full px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" />
          <input type="password" name="confirmPwd" placeholder="Confirm new password" required class="w-full px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" />
          <p id="pwd-msg" class="text-xs hidden"></p>
          <button type="submit" class="w-full bg-terracotta text-white py-2 rounded-lg text-sm font-semibold hover:bg-terracotta-dark">Update Password</button>
        </form>
      </div>

      ${isManager ? `
      <!-- Business settings -->
      <div class="bg-cream border border-ink/10 rounded-2xl p-5 lg:col-span-2">
        <h3 class="font-display text-lg font-semibold mb-3">Business Settings <span class="text-xs font-normal text-ink/40">(Manager only)</span></h3>
        <form id="biz-form" class="grid sm:grid-cols-2 gap-3">
          <div><label class="text-xs text-ink/60">Business Name</label><input name="businessName" value="${escapeHtml(s.businessName)}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" /></div>
          <div><label class="text-xs text-ink/60">Tagline</label><input name="tagline" value="${escapeHtml(s.tagline)}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" /></div>
          <div><label class="text-xs text-ink/60">Address</label><input name="address" value="${escapeHtml(s.address)}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" /></div>
          <div><label class="text-xs text-ink/60">Phone</label><input name="phone" value="${escapeHtml(s.phone)}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" /></div>
          <div><label class="text-xs text-ink/60">M-Pesa Till Number</label><input name="mpesaTill" value="${escapeHtml(s.mpesaTill)}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" /></div>
          <div><label class="text-xs text-ink/60">Number of Tables</label><input name="tableCount" type="number" min="1" max="60" value="${s.tableCount}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" /></div>
          <div><label class="text-xs text-ink/60">VAT Rate (%)</label><input name="vatRate" type="number" min="0" max="100" step="0.1" value="${s.vatRate * 100}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" /></div>
          <div><label class="text-xs text-ink/60">Service Charge (%)</label><input name="serviceChargeRate" type="number" min="0" max="100" step="0.1" value="${s.serviceChargeRate * 100}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" /></div>
          <div class="sm:col-span-2">
            <label class="text-xs text-ink/60">Payment Methods (comma-separated)</label>
            <input name="paymentMethods" value="${escapeHtml(s.paymentMethods.join(", "))}" class="w-full mt-1 px-3 py-2 rounded-lg border border-ink/15 bg-white/70 dark:bg-charcoal/40 text-sm" />
          </div>
          <div class="sm:col-span-2 flex justify-end">
            <button type="submit" class="px-4 py-2 rounded-lg text-sm font-semibold bg-deepgreen text-cream hover:opacity-90">Save Business Settings</button>
          </div>
        </form>
        <p class="text-xs text-ink/40 mt-3">Tip: manage the dish list itself from the <button onclick="navigateTo('menu')" class="underline">Menu</button> page.</p>
      </div>` : ""}
    </div>
  `);

  document.getElementById("dark-toggle").onclick = () => {
    const settings = getSettings();
    settings.theme = settings.theme === "dark" ? "light" : "dark";
    saveSettings(settings);
    applyTheme(settings.theme);
    renderSettingsSection();
  };

  document.getElementById("pwd-form").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const msg = document.getElementById("pwd-msg");
    if (fd.get("newPwd") !== fd.get("confirmPwd")) {
      msg.textContent = "New passwords do not match."; msg.className = "text-xs text-red-700"; msg.classList.remove("hidden");
      return;
    }
    const result = await Auth.changePassword(fd.get("oldPwd"), fd.get("newPwd"));
    msg.textContent = result.message;
    msg.className = `text-xs ${result.ok ? "text-emerald-700" : "text-red-700"}`;
    msg.classList.remove("hidden");
    if (result.ok) e.target.reset();
  };

  if (isManager) {
    document.getElementById("biz-form").onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const settings = getSettings();
      Object.assign(settings, {
        businessName: fd.get("businessName"), tagline: fd.get("tagline"),
        address: fd.get("address"), phone: fd.get("phone"), mpesaTill: fd.get("mpesaTill"),
        vatRate: Number(fd.get("vatRate")) / 100, serviceChargeRate: Number(fd.get("serviceChargeRate")) / 100,
        paymentMethods: fd.get("paymentMethods").split(",").map((s) => s.trim()).filter(Boolean),
      });
      const newCount = Number(fd.get("tableCount"));
      if (newCount !== settings.tableCount) {
        const tables = getTables();
        if (newCount > tables.length) {
          for (let i = tables.length + 1; i <= newCount; i++) tables.push({ id: i, status: "Free", orderId: null });
        } else {
          while (tables.length > newCount) tables.pop();
        }
        saveTables(tables);
        settings.tableCount = newCount;
      }
      saveSettings(settings);
      toast("Business settings updated.");
      renderSettingsSection();
    };
  }
}

/* ---------------------------------------------------------
   12. MODAL SYSTEM + CONFIRM DIALOG
   --------------------------------------------------------- */
function openModal(innerHtml, { size = "md" } = {}) {
  const widths = { md: "max-w-lg", xl: "max-w-4xl" };
  document.getElementById("modal-root").innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" id="modal-backdrop">
      <div class="bg-cream dark:bg-charcoal text-ink dark:text-cream rounded-2xl shadow-2xl w-full ${widths[size]} p-5 md:p-6 animate-modal-in max-h-[90vh] overflow-y-auto" onclick="event.stopPropagation()">
        ${innerHtml}
      </div>
    </div>`;
  document.getElementById("modal-backdrop").onclick = closeModal;
  icons();
}
function closeModal() { document.getElementById("modal-root").innerHTML = ""; }

function confirmAction(message, onConfirm) {
  openModal(`
    <div class="text-center">
      <i data-lucide="alert-triangle" class="w-10 h-10 mx-auto text-terracotta mb-3"></i>
      <p class="font-medium mb-5">${escapeHtml(message)}</p>
      <div class="flex justify-center gap-2">
        <button onclick="closeModal()" class="px-4 py-2 rounded-lg text-sm font-medium hover:bg-ink/5">Cancel</button>
        <button id="confirm-yes" class="px-4 py-2 rounded-lg text-sm font-semibold bg-red-700 text-white hover:bg-red-800">Yes, Continue</button>
      </div>
    </div>`);
  document.getElementById("confirm-yes").onclick = onConfirm;
}
