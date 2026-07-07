/* ============================================================
   SWADAQTA POS — utils.js
   Small shared helpers used across the app.
   ============================================================ */

/* Format a number as Kenyan Shillings, e.g. 1234.5 -> "KSh 1,234.50" */
function formatKsh(amount) {
  const n = Number(amount) || 0;
  return "KSh " + n.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* Short unique id, e.g. "ord_l3f9k2a1" */
function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/* Escape user-entered text before injecting into innerHTML */
function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* Human friendly date/time, e.g. "08 Jul 2026, 14:32" */
function formatDateTime(iso) {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleString("en-KE", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function isSameDay(iso, ref = new Date()) {
  const d = new Date(iso);
  return d.getFullYear() === ref.getFullYear() &&
         d.getMonth() === ref.getMonth() &&
         d.getDate() === ref.getDate();
}

/* Toast notifications (top-right, auto-dismiss) */
function toast(message, type = "success") {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const colors = {
    success: "bg-emerald-700",
    error: "bg-red-700",
    info: "bg-amber-700",
  };
  const el = document.createElement("div");
  el.className = `${colors[type] || colors.info} text-cream px-4 py-3 rounded-lg shadow-lg text-sm font-medium flex items-center gap-2 animate-slide-in`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add("animate-fade-out");
    setTimeout(() => el.remove(), 300);
  }, 2600);
}

/* Simple deterministic "fake QR" generator — draws a pixel grid
   derived from a hash of the input string. This is a *visual
   simulation* of an M-Pesa QR code (per project spec), not a real
   scannable code, and needs no external network call. */
function renderFakeQR(text, size = 180) {
  const cells = 21; // like a small QR version
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  const rand = (seed) => {
    // xorshift-ish PRNG seeded per-cell for a stable pattern
    let x = (seed ^ hash) >>> 0;
    x ^= x << 13; x >>>= 0;
    x ^= x >> 17;
    x ^= x << 5; x >>>= 0;
    return (x % 100) / 100;
  };
  const cell = size / cells;
  let rects = "";
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      // Draw the 3 finder squares (corners) like a real QR code
      const inFinder =
        (r < 7 && c < 7) || (r < 7 && c >= cells - 7) || (r >= cells - 7 && c < 7);
      let on;
      if (inFinder) {
        const lr = r < 7 ? r : r - (cells - 7);
        const lc = c < 7 ? c : c - (cells - 7);
        const ring = Math.max(Math.abs(lr - 3), Math.abs(lc - 3));
        on = ring === 3 || ring === 1;
      } else {
        on = rand(r * cells + c) > 0.55;
      }
      if (on) {
        rects += `<rect x="${c * cell}" y="${r * cell}" width="${cell}" height="${cell}" fill="#1F4D3A"/>`;
      }
    }
  }
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="bg-white rounded-lg p-2 shadow-inner">${rects}</svg>`;
}

function debounce(fn, wait = 250) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}
