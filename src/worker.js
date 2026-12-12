/**
 * Green Ocean — Cloudflare Worker
 * Serves the website from /public and a small API under /api/*.
 *
 * Bindings (see wrangler.jsonc):
 *   DATA   KV namespace   — store data, orders, messages, subscribers, reviews
 *   MAIL   send_email     — emails the shop owner (Cloudflare Email Routing)
 *   ASSETS static assets  — the website files
 * Secrets (Cloudflare → Worker → Settings → Variables and Secrets):
 *   ADMIN_PASSWORD         required to change anything from the admin panel
 *   BREVO_API_KEY          optional — sends thank-you emails/newsletters to customers
 *   SUPABASE_SERVICE_ROLE_KEY optional — enables Admin listing/block/unblock/delete of Supabase Auth
 *                          users, and guest-order auto-account (a guest order creates a Supabase
 *                          account for the customer's email and emails them a random password;
 *                          needs BREVO_API_KEY too, otherwise the step is skipped quietly)
 *   TURNSTILE_SECRET_KEY   optional — when set, COD checkout must pass Turnstile; until then COD
 *                          orders are flagged "pending confirmation" for the owner to verify
 *   RAZORPAY_WEBHOOK_SECRET optional — enables POST /api/webhooks/razorpay (order recovery)
 *   CASHFREE_WEBHOOK_SECRET optional — enables POST /api/webhooks/cashfree (falls back to CASHFREE_SECRET_KEY)
 * Variables:
 *   OWNER_EMAIL            where order / contact emails go (must be verified in Email Routing)
 *   FROM_EMAIL             sender address on your domain, e.g. website@greenocean.co.in
 *   STORE_NAME, SUPPORT_EMAIL
 */
import { EmailMessage } from "cloudflare:email";

const MAX_STORE_BYTES = 20 * 1024 * 1024;
const MAX_MEDIA_JSON_BYTES = 9 * 1024 * 1024;
const MAX_MEDIA_BYTES = 6 * 1024 * 1024;
// Same public Supabase project details used by the storefront. No service-role key is required.
// The Worker verifies a customer's access token against Supabase before marking an account Registered.
const SUPABASE_URL = "https://kkuxyrwklyszargqfgzw.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtrdXh5cndrbHlzemFyZ3FmZ3p3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAwNjg5MDMsImV4cCI6MjEwNTY0NDkwM30.mgUkIgAU51nTgua8TxDmJ8gOwXOQQ4acDLpv1diQGYY";
const RULES = {
  name: (v) => /^[A-Za-z][A-Za-z .']{1,39}$/.test(String(v || "").trim()),
  email: (v) => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(String(v || "").trim()),
  phone: (v) => /^[6-9][0-9]{9}$/.test(String(v || "").replace(/[^0-9]/g, "")),
  pin: (v) => /^[1-9][0-9]{5}$/.test(String(v || "").trim()),
  text: (v, min = 3, max = 4000) => { const s = String(v || "").trim(); return s.length >= min && s.length <= max; },
};

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
const bad = (msg, status = 400) => json({ ok: false, error: msg }, status);

function safeEqual(a, b) {
  a = String(a || ""); b = String(b || "");
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const isAdmin = (req, env) => !!env.ADMIN_PASSWORD && safeEqual(req.headers.get("x-admin-key"), env.ADMIN_PASSWORD);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

async function supabaseUserFromRequest(req) {
  const auth = String(req.headers.get("authorization") || "");
  const m = auth.match(/^Bearer\s+(.+)$/i); if (!m) return null;
  try {
    const r = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: SUPABASE_ANON_KEY, authorization: "Bearer " + m[1] } });
    if (!r.ok) return null;
    const u = await r.json(); const email = String(u && u.email || "").trim().toLowerCase();
    if (!u || !u.id || !RULES.email(email)) return null;
    const meta = u.user_metadata || {};
    return { id: String(u.id), email, name: String(meta.name || meta.full_name || email.split("@")[0]).slice(0, 80), phone: String(meta.phone || u.phone || "").replace(/[^0-9]/g, "").slice(-10), provider: String((u.app_metadata && u.app_metadata.provider) || "email") };
  } catch (e) { return null; }
}
async function rememberRegisteredAccount(env, user) {
  if (!user || !RULES.email(user.email)) return null;
  const key = "account:" + user.email; const now = new Date().toISOString();
  const old = (await env.DATA.get(key, "json")) || {};
  const account = { ...old, id: user.id, email: user.email, name: user.name || old.name || "", phone: user.phone || old.phone || "", provider: user.provider || old.provider || "email", registered: true, firstSeenAt: old.firstSeenAt || now, lastSeenAt: now };
  await env.DATA.put(key, JSON.stringify(account)); return account;
}

/* ---------- guest-order auto-account ----------
   A guest order creates a Supabase account for the customer's email so the
   order is never "lost": they can sign in later and see every order, even
   if they forget the order ID. The random password is returned ONLY to the
   caller for the confirmation email — it is never stored, logged, or put in
   any API response. Without SUPABASE_SERVICE_ROLE_KEY (or without
   BREVO_API_KEY to deliver the password) the step is skipped quietly and
   the order still goes through exactly as before. */
function strongPassword(len = 16) {
  const sets = ["ABCDEFGHJKMNPQRSTUVWXYZ", "abcdefghjkmnpqrstuvwxyz", "23456789", "!@#$%*?"];
  const all = sets.join("");
  const pick = (set) => { const b = new Uint8Array(1); crypto.getRandomValues(b); return set[b[0] % set.length]; };
  const chars = sets.map(pick); // one of each kind, guaranteed
  while (chars.length < len) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) { const b = new Uint8Array(1); crypto.getRandomValues(b); const j = b[0] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join("");
}
async function supabaseFindUserByEmail(env, email) {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: key, authorization: `Bearer ${key}` };
  for (let page = 1; page <= 10; page++) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`, { headers });
    if (!r.ok) return { error: true };
    const data = await r.json();
    const users = Array.isArray(data) ? data : (Array.isArray(data.users) ? data.users : []);
    const hit = users.find((u) => String(u.email || "").trim().toLowerCase() === email);
    if (hit) return { user: hit };
    if (users.length < 200) break;
  }
  return { user: null };
}
async function ensureGuestAccount(env, { email, name, phone, address }) {
  email = String(email || "").trim().toLowerCase();
  if (!RULES.email(email)) return { state: "skipped", reason: "bad-email" };
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return { state: "skipped", reason: "no-service-key" };
  if (!env.BREVO_API_KEY) return { state: "skipped", reason: "no-brevo-key" }; // password could never reach the customer
  try {
    const marker = "autoacct:" + email;
    const known = await env.DATA.get("account:" + email, "json");
    if (known && known.registered) return { state: "existing", userId: String(known.id || "") };
    if (await env.DATA.get(marker)) return { state: "existing", userId: "" };
    const found = await supabaseFindUserByEmail(env, email);
    if (found.error) return { state: "failed", reason: "supabase-unreachable" };
    if (found.user) {
      const meta = found.user.user_metadata || {};
      await rememberRegisteredAccount(env, { id: String(found.user.id), email,
        name: String(meta.name || meta.full_name || name || ""), phone: String(meta.phone || phone || ""),
        provider: String((found.user.app_metadata && found.user.app_metadata.provider) || "email") });
      await env.DATA.put(marker, "1");
      return { state: "existing", userId: String(found.user.id) };
    }
    const password = strongPassword();
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
      method: "POST",
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ email, password, email_confirm: true,
        user_metadata: { name: String(name || "").slice(0, 80), phone: String(phone || "").replace(/[^0-9]/g, "").slice(-10), auto_created: true } }),
    });
    if (!r.ok) {
      const txt = await r.text().catch(() => "");
      if (r.status === 422 || /already|exists|registered/i.test(txt)) {
        await env.DATA.put(marker, "1");
        return { state: "existing", userId: "" };
      }
      return { state: "failed", reason: "create-failed-" + r.status };
    }
    const user = await r.json();
    const userId = String(user && user.id || "");
    // Profile row so the account page shows name/phone/address right away.
    // Best effort only — the account works without it.
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/profiles`, {
        method: "POST",
        headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({ id: userId, name: String(name || "").slice(0, 80), email,
          phone: String(phone || "").replace(/[^0-9]/g, "").slice(-10), address: String(address || "").slice(0, 300) }),
      });
    } catch (e) {}
    await rememberRegisteredAccount(env, { id: userId, email, name, phone, provider: "email" });
    await env.DATA.put(marker, "1");
    return { state: "created", userId, password };
  } catch (e) { return { state: "failed", reason: "exception" }; }
}

async function readJSON(req, limit = 200000) {
  const text = await req.text();
  if (text.length > limit) throw new Error("too big");
  return JSON.parse(text || "{}");
}
/* The old seed shipped a secret 20%-off coupon in the public JS, so anyone
   could read and use it. That exact seed row (and the inactive seed WELCOME
   row) is dropped from stored data on every read, so it stops working at
   once. A coupon the owner created or edited (different id/value/min/
   display) never matches and is never touched. */
function isSeedSecretCoupon(c) {
  if (!c) return false;
  const code = String(c.code || "").toUpperCase();
  if (code === "PLANT20") return String(c.id) === "k2" && c.type === "percent" && Number(c.value) === 20 && Number(c.min) === 999 && !c.homePromo;
  if (code === "WELCOME") return String(c.id) === "k4" && c.type === "percent" && Number(c.value) === 15 && Number(c.min) === 399 && !c.active && !c.homePromo;
  return false;
}
async function getStore(env) {
  const s = (await env.DATA.get("store", "json")) || null;
  if (s && Array.isArray(s.coupons)) s.coupons = s.coupons.filter((c) => !isSeedSecretCoupon(c));
  return s;
}

async function saveStore(env, store, origin = "") {
  if (!store || !Array.isArray(store.products)) return null;
  store.updatedAt = new Date().toISOString();
  await env.DATA.put("store", JSON.stringify(store));
  await env.DATA.put("ver", store.updatedAt);
  if (origin && typeof caches !== "undefined") {
    try { await caches.default.delete(new Request(origin + "/api/version")); } catch (e) {}
  }
  return store.updatedAt;
}
async function logInventory(env, { productId, productName, before, after, reason, ref = "", actor = "system" }) {
  const at = new Date().toISOString();
  const entry = { id: crypto.randomUUID(), productId, productName, before: Number(before || 0), after: Number(after || 0),
    delta: Number(after || 0) - Number(before || 0), reason: String(reason || "Stock update").slice(0, 140), ref: String(ref || "").slice(0, 80), actor, at, date: todayIST() };
  await env.DATA.put(`invlog:${at}:${entry.id}`, JSON.stringify(entry));
  return entry;
}
async function findOrder(env, id) {
  const idx = await env.DATA.get("orderid:" + id);
  if (idx) { const order = await env.DATA.get(idx, "json"); if (order) return { key: idx, order }; }
  const l = await env.DATA.list({ prefix: "order:", limit: 1000 });
  for (const k of l.keys) {
    if (k.name.endsWith(":" + id)) { const order = await env.DATA.get(k.name, "json"); if (order) return { key: k.name, order }; }
  }
  return null;
}

const firstOrderOnly = (c) => !!(c && (c.firstOrderOnly || String(c.code || "").toUpperCase() === "FREESHIP"));
async function hasPriorOrder(env, email) {
  email = String(email || "").trim().toLowerCase();
  if (!email) return false;
  const marker = "ordered:" + email;
  if (await env.DATA.get(marker)) return true;
  let cursor;
  do {
    const l = await env.DATA.list({ prefix: "order:", limit: 1000, ...(cursor ? { cursor } : {}) });
    for (const k of l.keys) {
      const order = await env.DATA.get(k.name, "json");
      if (order && String(order.email || "").trim().toLowerCase() === email) {
        await env.DATA.put(marker, "1");
        return true;
      }
    }
    if (l.list_complete) break;
    cursor = l.cursor;
  } while (cursor);
  return false;
}
function pushOrderEvent(order, status, note = "") {
  order.events = Array.isArray(order.events) ? order.events : [];
  order.events.push({ status, note: String(note || "").slice(0, 180), at: new Date().toISOString() });
  if (order.events.length > 40) order.events = order.events.slice(-40);
}
function orderItemsAmount(order, reqItems) {
  const wanted = Array.isArray(reqItems) ? reqItems : [];
  let total = 0;
  const items = [];
  for (const w of wanted) {
    const oi = (order.items || []).find((i) => String(i.id) === String(w.id));
    if (!oi) continue;
    const qty = Math.max(1, Math.min(Number(oi.qty || 1), parseInt(w.qty, 10) || 1));
    items.push({ id: oi.id, name: oi.name, qty, price: Number(oi.price || 0) });
    total += Number(oi.price || 0) * qty;
  }
  return { items, total };
}

/* ---------- managed admin media ---------- */
function mediaPathId(v) {
  try { const u = new URL(String(v || ""), "https://local.invalid"); const m = u.pathname.match(/^\/media\/([A-Za-z0-9-]+)$/); return m ? m[1] : ""; } catch { return ""; }
}
function collectManagedMedia(value, out = new Set()) {
  if (typeof value === "string") { const id = mediaPathId(value); if (id) out.add(id); return out; }
  if (Array.isArray(value)) { for (const x of value) collectManagedMedia(x, out); return out; }
  if (value && typeof value === "object") for (const x of Object.values(value)) collectManagedMedia(x, out);
  return out;
}
function decodeDataUrl(dataUrl) {
  const m = String(dataUrl || "").match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!m) throw new Error("Unsupported image format");
  const bin = atob(m[2].replace(/\s+/g, ""));
  if (bin.length > MAX_MEDIA_BYTES) throw new Error("Image is too large");
  const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, type: m[1].toLowerCase() };
}
async function serveManagedMedia(env, id) {
  const key = "media:" + id;
  const got = await env.DATA.getWithMetadata(key, "arrayBuffer");
  if (!got || !got.value) return new Response("Not found", { status: 404 });
  const type = (got.metadata && got.metadata.contentType) || "application/octet-stream";
  return new Response(got.value, { headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
async function deleteUnreferencedOldMedia(env, oldStore, newStore) {
  const oldRefs = collectManagedMedia(oldStore), newRefs = collectManagedMedia(newStore);
  const jobs = []; for (const id of oldRefs) if (!newRefs.has(id)) jobs.push(env.DATA.delete("media:" + id));
  if (jobs.length) await Promise.all(jobs);
}

/* ---------- security helpers ---------- */
const CSP = [
  "default-src 'self'",
  // Inline GA4/Meta snippets + inline onerror fallbacks need 'unsafe-inline'; gateway SDKs need eval in some browsers.
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://connect.facebook.net https://cdn.jsdelivr.net https://challenges.cloudflare.com https://checkout.razorpay.com https://sdk.cashfree.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://checkout.razorpay.com https://sdk.cashfree.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://kkuxyrwklyszargqfgzw.supabase.co wss://kkuxyrwklyszargqfgzw.supabase.co https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://connect.facebook.net https://www.facebook.com https://challenges.cloudflare.com https://api.razorpay.com https://checkout.razorpay.com https://lumberjack.razorpay.com https://sdk.cashfree.com https://api.cashfree.com",
  "frame-src 'self' https://challenges.cloudflare.com https://checkout.razorpay.com https://api.razorpay.com https://sdk.cashfree.com https://www.facebook.com",
  "worker-src 'self' blob:",
  "media-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.razorpay.com https://api.razorpay.com https://sdk.cashfree.com",
  "frame-ancestors 'self'",
].join("; ");
function withSecurity(resp) {
  if (!resp) return resp;
  const h = new Headers(resp.headers);
  h.set("content-security-policy", CSP);
  h.set("strict-transport-security", "max-age=31536000; includeSubDomains");
  h.set("x-content-type-options", "nosniff");
  h.set("x-frame-options", "SAMEORIGIN");
  h.set("referrer-policy", "strict-origin-when-cross-origin");
  h.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  h.set("cross-origin-opener-policy", "same-origin-allow-popups");
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
}
const clientIp = (req) => req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "local";
function randomCode(len = 8) {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L look-alikes
  const bytes = new Uint8Array(len); crypto.getRandomValues(bytes);
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}
/* Order ID: GO + financial-year start year (Apr–Mar, IST) + 6 random digits,
   e.g. GO2026482917 for any order from 1 Apr 2026 to 31 Mar 2027. The owner
   reads the financial year straight off the ID for sales tracking. Tracking
   also requires the checkout mobile number and is rate-limited, so the
   6-digit random part cannot be brute-forced. Old GO<date>-<code> ids keep
   working: every lookup is by exact id. */
const fyStartYearIST = () => { const t = todayIST(); const y = +t.slice(0, 4), m = +t.slice(5, 7); return m >= 4 ? y : y - 1; };
function randomDigits(len = 6) {
  let out = "";
  while (out.length < len) {
    const bytes = new Uint8Array(len - out.length); crypto.getRandomValues(bytes);
    for (const b of bytes) { if (b < 250 && out.length < len) out += String(b % 10); } // rejection sampling: no modulo bias
  }
  return out;
}
const newOrderId = () => "GO" + fyStartYearIST() + randomDigits(6);
/* Uniqueness is checked against the orderid: index; on a collision a fresh
   random id is drawn. 1,000,000 ids per financial year, so retries stay rare. */
async function uniqueOrderId(env) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const id = newOrderId();
    if (!(await env.DATA.get("orderid:" + id))) return id;
  }
  throw new Error("Could not allocate a unique order id");
}

/* Admin-content URL hygiene: a stored javascript:/data:text link or image must never reach a browser. */
const LINK_KEYS = new Set(["link", "href", "url", "primaryLink", "secondaryLink", "instagram", "facebook", "youtube", "trackingUrl", "domain"]);
const IMG_KEYS = new Set(["img", "av", "photo", "image", "logo", "hero"]);
function safeStoredUrl(v, isImg) {
  const t = String(v || "").trim();
  if (!t) return t;
  if (/^(javascript|vbscript|data\s*:\s*text)/i.test(t)) return isImg ? "" : "#/shop";
  if (isImg && /^data:/i.test(t) && !/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);/i.test(t)) return "";
  return t;
}
function sanitizeStoreUrls(value, key = "") {
  if (typeof value === "string") {
    if (LINK_KEYS.has(key)) return safeStoredUrl(value, false);
    if (IMG_KEYS.has(key)) return safeStoredUrl(value, true);
    return value;
  }
  if (Array.isArray(value)) return value.map((x) => sanitizeStoreUrls(x, key));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = sanitizeStoreUrls(v, k);
    return out;
  }
  return value;
}

/* Store as STORED in KV (admin publish). Coupons + hiddenCustomers stay server-side only;
   admin credentials are never stored. The public GET uses publicViewStore() below. */
function publicStore(s) {
  if (!s || typeof s !== "object") return {};
  const out = {};
  for (const k of ["products", "categories", "banners", "coupons", "blogs", "pages", "reviews", "hiddenCustomers"]) if (Array.isArray(s[k])) out[k] = s[k];
  if (s.settings && typeof s.settings === "object") {
    const { adminPass, adminEmail, ...rest } = s.settings;
    out.settings = rest;
  }
  if (out.reviews) out.reviews = out.reviews.filter((r) => r && r.status === "Published");
  const clean = scrubStoreData(sanitizeStoreUrls(out));
  clean.updatedAt = new Date().toISOString();
  return clean;
}
/* Store as SHOWN to the public: no hidden-customer emails, only coupons the owner
   chose to display (homePromo) — secret coupons are validated server-side only. */
function publicViewStore(s) {
  if (!s || typeof s !== "object") return null;
  const out = {};
  for (const k of ["products", "categories", "banners", "blogs", "pages"]) if (Array.isArray(s[k])) out[k] = s[k];
  out.coupons = (Array.isArray(s.coupons) ? s.coupons : [])
    .filter((c) => c && c.active && c.homePromo)
    .map((c) => ({ id: c.id, code: c.code, type: c.type, value: c.value, min: c.min, active: true, homePromo: true, firstOrderOnly: firstOrderOnly(c) }));
  out.reviews = (Array.isArray(s.reviews) ? s.reviews : []).filter((r) => r && r.status === "Published");
  if (s.settings && typeof s.settings === "object") {
    const { adminPass, adminEmail, ...rest } = s.settings;
    out.settings = rest;
  }
  out.updatedAt = s.updatedAt || null;
  return scrubStoreData(sanitizeStoreUrls(out));
}

/* Honesty scrub for store data published by older versions: fixes the
   "Panters" spelling, drops demo reviews, removes the invented
   "10,000+ Plant Lovers" claim, aligns free-shipping wording with the real
   rule (₹499 or more), recomputes % OFF badges from price/MRP, and sets each
   product's rating/review-count from real published reviews only. */
const DEMO_REVIEW_IDS = new Set(["r1", "r2", "r3", "r4"]);
function scrubStoreText(s) {
  return s.replace(/Panters/g, "Planters").replace(/panters/g, "planters")
    .replace(/Orders above ₹499/g, "Orders of ₹499 or more")
    .replace(/Free Pan-India Delivery on Orders Above (\{freeShipAbove\}|₹[\d,]+)/g, "Free Pan-India Delivery on Orders of $1 or More");
}
function scrubStoreStrings(value) {
  if (typeof value === "string") return scrubStoreText(value);
  if (Array.isArray(value)) return value.map(scrubStoreStrings);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = scrubStoreStrings(v);
    return out;
  }
  return value;
}
function scrubStoreData(store) {
  if (!store || typeof store !== "object") return store;
  const out = scrubStoreStrings(store);
  if (Array.isArray(out.coupons)) out.coupons = out.coupons.filter((c) => !isSeedSecretCoupon(c));
  if (Array.isArray(out.reviews)) out.reviews = out.reviews.filter((r) => r && !DEMO_REVIEW_IDS.has(String(r.id)));
  const published = (Array.isArray(out.reviews) ? out.reviews : []).filter((r) => r && r.status === "Published");
  if (Array.isArray(out.products)) for (const p of out.products) {
    if (!p) continue;
    if (p.badge && /%|OFF/i.test(p.badge))
      p.badge = Number(p.mrp) > Number(p.price) ? Math.round((1 - Number(p.price) / Number(p.mrp)) * 100) + "% OFF" : "";
    if (p.name === "Areca Palm" && p.img === "img:cat_gardening") p.img = "img:content2";
    const revs = published.filter((r) => r.product === p.name);
    p.reviews = revs.length;
    p.rating = revs.length ? Math.round((revs.reduce((a, r) => a + Number(r.rating || 0), 0) / revs.length) * 10) / 10 : 0;
  }
  const why = out.settings && out.settings.content && out.settings.content.home && out.settings.content.home.why;
  if (Array.isArray(why)) out.settings.content.home.why = why.map((t) =>
    Array.isArray(t) && /10,000\+|Plant Lovers/i.test(t.join(" ")) ? ["gift", "Gift-Ready Packing", "Safe, soil-sealed boxes"] : t);
  const sup = out.settings && out.settings.content && out.settings.content.footer && out.settings.content.footer.support;
  if (Array.isArray(sup)) out.settings.content.footer.support = sup.map((x) =>
    Array.isArray(x) && x[0] === "Track Order" && x[1] === "#/orders" ? ["Track Order", "#/track"] : x);
  return out;
}

/* Fixed-window KV limiter: max `n` hits per `sec` window for an arbitrary key. */
async function limitedKey(env, key, n, sec) {
  const now = Date.now();
  let rec = null;
  try { rec = await env.DATA.get(key, "json"); } catch (e) {}
  if (!rec || typeof rec !== "object" || !rec.until || rec.until <= now) rec = { n: 0, until: now + sec * 1000 };
  if (rec.n >= n) return true;
  rec.n += 1;
  await env.DATA.put(key, JSON.stringify(rec), { expirationTtl: Math.max(60, Math.ceil((rec.until - now) / 1000)) });
  return false;
}
async function limited(env, req, bucket, n, sec) {
  return limitedKey(env, `rl:${bucket}:${clientIp(req)}`, n, sec);
}
/* Admin brute-force lockout: 5 DISTINCT wrong passwords from one IP lock admin
   access for 15 minutes; a correct password clears the counter. Only distinct
   wrong keys count (stored as truncated hashes, never the keys themselves):
   an old admin tab polling every 15s with the same stale key is one distinct
   failure and can no longer lock the owner out, while guessing different
   passwords still locks at 5. (Cloudflare WAF rate-limiting should ALSO be
   enabled in the dashboard — code alone cannot stop a distributed attack.) */
async function adminGuard(req, env) {
  if (!env.ADMIN_PASSWORD) return bad("ADMIN_PASSWORD secret is not set in Cloudflare yet.", 503);
  const key = `rl:adminfail:${clientIp(req)}`;
  const now = Date.now();
  let rec = null;
  try { rec = await env.DATA.get(key, "json"); } catch (e) {}
  if (rec && rec.lockUntil && rec.lockUntil > now)
    return bad("Too many wrong admin passwords. Please wait 15 minutes and try again.", 429);
  if (isAdmin(req, env)) {
    if (rec) { try { await env.DATA.delete(key); } catch (e) {} }
    return null;
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(req.headers.get("x-admin-key") || "")));
  const hash = [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  const seen = rec && rec.until && rec.until > now && Array.isArray(rec.hashes) ? rec.hashes : [];
  if (!seen.includes(hash)) seen.push(hash);
  const lockUntil = seen.length >= 5 ? now + 15 * 60 * 1000 : 0;
  await env.DATA.put(key, JSON.stringify({ hashes: seen.slice(-20), until: now + 15 * 60 * 1000, lockUntil }), { expirationTtl: 15 * 60 });
  return bad(lockUntil ? "Too many wrong admin passwords. Admin access is locked for 15 minutes." : "Wrong admin password.", lockUntil ? 429 : 401);
}
/* Blocked delivery pincodes: the same Admin → Website Settings list (and the
   same prefix rule) the storefront pincode checker uses. Entries may be full
   pincodes or prefixes, e.g. "799, 744101" blocks 799xxx and 744101. */
function pinBlockedError(store, pin) {
  const p = String(pin || "").replace(/[^0-9]/g, "");
  if (!/^[1-9][0-9]{5}$/.test(p)) return "";
  const blocked = String((store && store.settings && store.settings.pinBlocked) || "")
    .split(/[\s,]+/).map((x) => x.replace(/[^0-9]/g, "")).filter(Boolean);
  if (!blocked.some((b) => p.startsWith(b))) return "";
  const phone = String((store && store.settings && store.settings.phone) || "").trim();
  return `Sorry, we cannot deliver to ${p} yet.` + (phone ? ` Please WhatsApp us on ${phone} and we will try to help.` : " Please contact us and we will try to help.");
}
const paymentEnabled = (store, pay) => {
  const s = (store && store.settings) || {};
  if (pay === "COD") return s.codEnabled !== false;
  if (pay === "Razorpay") return s.razorpayEnabled !== false;
  if (pay === "Cashfree") return s.cashfreeEnabled !== false;
  return false;
};
async function verifyTurnstile(env, token, req) {
  if (!env.TURNSTILE_SECRET_KEY) return { configured: false, ok: false };
  if (!token) return { configured: true, ok: false };
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: String(token), remoteip: clientIp(req) });
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const data = await r.json().catch(() => ({}));
    return { configured: true, ok: !!(r.ok && data.success) };
  } catch (e) { return { configured: true, ok: false }; }
}
/* Order ownership: matching email PLUS either a verified sign-in token for that
   email, or the last 4 digits of the order's phone number. Email + order id alone
   (the old rule) is no longer enough. */
async function orderOwnership(req, env, order, email, phoneLast4) {
  const em = String(email || "").trim().toLowerCase();
  if (!order || !RULES.email(em) || String(order.email || "").toLowerCase() !== em) return false;
  const last4 = String(phoneLast4 || "").replace(/[^0-9]/g, "").slice(-4);
  if (last4.length === 4 && String(order.phone || "").replace(/[^0-9]/g, "").slice(-4) === last4) return true;
  const user = await supabaseUserFromRequest(req);
  return !!(user && user.email === em);
}
async function hmacBytes(secret, msg) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
const hmacHex = async (secret, msg) => [...await hmacBytes(secret, msg)].map((b) => b.toString(16).padStart(2, "0")).join("");
const hmacB64 = async (secret, msg) => btoa(String.fromCharCode(...await hmacBytes(secret, msg)));
/* Checkout draft saved when a gateway order is created, so a payment webhook can
   still create the order if the customer's browser closes after paying. */
function checkoutDraft(d) {
  if (!d || !RULES.name(d.name) || !RULES.phone(d.phone) || !RULES.email(d.email) ||
      !RULES.text(d.address, 10, 300) || !RULES.pin(d.pin) || !RULES.text(d.city, 2, 60) ||
      !Array.isArray(d.items) || !d.items.length || d.items.length > 50) return null;
  return { name: String(d.name).trim(), phone: String(d.phone).replace(/[^0-9]/g, ""), email: String(d.email).trim().toLowerCase(),
    address: String(d.address).trim(), city: String(d.city).trim(), pin: String(d.pin).trim(),
    note: String(d.note || "").slice(0, 200), coupon: String(d.coupon || ""), via: d.via === "WhatsApp" ? "WhatsApp" : "Website",
    items: d.items.map((i) => ({ id: String(i.id), qty: Math.max(1, Math.min(99, parseInt(i.qty, 10) || 1)) })) };
}
async function savePendingDraft(env, gateway, ref, d) {
  const draft = checkoutDraft(d);
  if (draft && ref) await env.DATA.put(`pending:${gateway}:${ref}`, JSON.stringify({ ...draft, savedAt: new Date().toISOString() }), { expirationTtl: 7 * 24 * 3600 });
}

/* ---------- email ---------- */
function b64utf8(s) { const bytes = new TextEncoder().encode(s); let bin = ""; bytes.forEach((b) => (bin += String.fromCharCode(b))); return btoa(bin); }
function mime({ from, fromName, to, replyTo, subject, html, text }) {
  const boundary = "go_" + crypto.randomUUID().replace(/-/g, "");
  const head = [
    `From: =?UTF-8?B?${b64utf8(fromName || "Green Ocean Website")}?= <${from}>`,
    `To: <${to}>`,
    replyTo ? `Reply-To: <${replyTo}>` : null,
    `Subject: =?UTF-8?B?${b64utf8(subject)}?=`,
    `Message-ID: <${crypto.randomUUID()}@${from.split("@")[1]}>`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ].filter(Boolean).join("\r\n");
  const part = (type, body) => `--${boundary}\r\nContent-Type: ${type}; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64utf8(body).replace(/.{1,76}/g, "$&\r\n")}`;
  return `${head}\r\n\r\n${part("text/plain", text)}\r\n${part("text/html", html)}\r\n--${boundary}--\r\n`;
}
async function mailOwner(env, { subject, html, text, replyTo }) {
  if (!env.MAIL || !env.OWNER_EMAIL || !env.FROM_EMAIL) return { sent: false, reason: "mail not configured" };
  try {
    const raw = mime({ from: env.FROM_EMAIL, fromName: `${env.STORE_NAME || "Green Ocean"} Website`, to: env.OWNER_EMAIL, replyTo, subject, html, text });
    await env.MAIL.send(new EmailMessage(env.FROM_EMAIL, env.OWNER_EMAIL, raw));
    return { sent: true };
  } catch (e) { return { sent: false, reason: String(e && e.message || e) }; }
}
async function mailCustomer(env, { to, name, subject, html }) {
  if (!env.BREVO_API_KEY) return { sent: false, reason: "no BREVO_API_KEY" };
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { name: env.STORE_NAME || "Green Ocean", email: env.SUPPORT_EMAIL || env.FROM_EMAIL },
        to: [{ email: to, name }], replyTo: { email: env.SUPPORT_EMAIL || env.FROM_EMAIL }, subject, htmlContent: html }),
    });
    return { sent: r.ok };
  } catch (e) { return { sent: false }; }
}
function shell(title, inner, env) {
  return `<!doctype html><html><body style="margin:0;background:#F3F6F2;font-family:Arial,Helvetica,sans-serif;color:#16221C">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px">
   <div style="background:#0C3A28;color:#fff;border-radius:14px 14px 0 0;padding:18px 22px;font-size:20px;font-weight:bold">🌿 ${esc(env.STORE_NAME || "Green Ocean")}</div>
   <div style="background:#fff;border-radius:0 0 14px 14px;padding:22px;border:1px solid #E2E7E3;border-top:0">
    <h2 style="margin:0 0 12px;font-size:19px;color:#0C3A28">${esc(title)}</h2>${inner}</div>
   <p style="text-align:center;font-size:12px;color:#6B7A72;margin:14px 0 0">${esc(env.STORE_NAME || "Green Ocean")} · Balihari, Dhanbad, Jharkhand 828116 · ${esc(env.SUPPORT_EMAIL || "")}</p>
  </div></body></html>`;
}
const row = (k, v) => `<tr><td style="padding:6px 0;color:#6B7A72;width:130px;vertical-align:top">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`;

async function mailOrderUpdate(env, order, title, message) {
  if (!order || !RULES.email(order.email)) return { sent: false };
  const track = order.trackingUrl ? `<p style="margin:14px 0"><a href="${esc(order.trackingUrl)}" style="display:inline-block;background:#0F4632;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px">Track shipment</a></p>` : "";
  const ship = order.awb || order.courier ? `<table style="width:100%;font-size:14px">${order.courier ? row("Courier", order.courier) : ""}${order.awb ? row("AWB / Tracking", order.awb) : ""}</table>` : "";
  return mailCustomer(env, { to: order.email, name: order.name, subject: `${title} — ${order.id}`,
    html: shell(title, `<p style="font-size:15px;line-height:1.65">${esc(message)}</p>${ship}${track}<p style="font-size:13px;color:#6B7A72">Order ${esc(order.id)} · ${inr(order.total)}</p>`, env) });
}


async function supabaseAdminUsers(env) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return { ok: false, status: 503, error: "Add SUPABASE_SERVICE_ROLE_KEY as a Worker secret to manage Supabase Auth users." };
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: key, authorization: `Bearer ${key}` };
  const out = [];
  try {
    for (let page = 1; page <= 10; page++) {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`, { headers });
      if (!r.ok) return { ok: false, status: 502, error: "Could not load Supabase Auth users." };
      const data = await r.json();
      const users = Array.isArray(data) ? data : (Array.isArray(data.users) ? data.users : []);
      for (const u of users) {
        const meta = u.user_metadata || {};
        const bannedUntil = u.banned_until || null;
        const blocked = !!(bannedUntil && new Date(bannedUntil).getTime() > Date.now());
        out.push({ id: String(u.id || ""), email: String(u.email || "").toLowerCase(), phone: String(meta.phone || u.phone || ""),
          name: String(meta.name || meta.full_name || (u.email || "").split("@")[0] || "Customer").slice(0, 100),
          provider: String((u.app_metadata && u.app_metadata.provider) || "email"), createdAt: u.created_at || "", lastSignInAt: u.last_sign_in_at || "", blocked, bannedUntil });
      }
      if (users.length < 200) break;
    }
    return { ok: true, users: out.filter(u => u.id && RULES.email(u.email)) };
  } catch (e) { return { ok: false, status: 502, error: "Could not reach Supabase Auth." }; }
}
async function supabaseAdminUserAction(env, id, action) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return { ok: false, status: 503, error: "Add SUPABASE_SERVICE_ROLE_KEY as a Worker secret to manage Supabase Auth users." };
  id = String(id || "").trim(); if (!/^[A-Za-z0-9-]{20,80}$/.test(id)) return { ok: false, status: 400, error: "A valid Supabase user id is required." };
  const key = env.SUPABASE_SERVICE_ROLE_KEY, headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
  const url = `${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(id)}`;
  try {
    const r = action === "delete"
      ? await fetch(url, { method: "DELETE", headers })
      : await fetch(url, { method: "PUT", headers, body: JSON.stringify({ ban_duration: action === "block" ? "87600h" : "none" }) });
    if (!r.ok) return { ok: false, status: 502, error: `Could not ${action} that Supabase account.` };
    return { ok: true };
  } catch (e) { return { ok: false, status: 502, error: "Could not reach Supabase Auth." }; }
}
async function sendNewsletterCampaign(env, campaign, subscribers) {
  let sent = 0, failed = 0;
  const cleanBody = esc(campaign.body).replace(/\n/g, "<br>");
  const html = shell(campaign.subject, `<p style="font-size:15px;line-height:1.7">${cleanBody}</p><p style="font-size:12px;color:#6B7A72;margin-top:20px">You received this because you subscribed to Green Ocean updates.</p>`, env);
  for (let i = 0; i < subscribers.length; i += 20) {
    const batch = subscribers.slice(i, i + 20);
    const res = await Promise.allSettled(batch.map(s => mailCustomer(env, { to: s.email, name: (s.name || s.email || "friend").split("@")[0], subject: campaign.subject, html })));
    res.forEach(x => { if (x.status === "fulfilled" && x.value && x.value.sent) sent++; else failed++; });
  }
  campaign.sent = sent; campaign.failed = failed; campaign.status = failed && !sent ? "Failed" : "Sent"; campaign.completedAt = new Date().toISOString();
  await env.DATA.put(campaign._key, JSON.stringify(campaign));
}

/* ---------- Payments (Razorpay / Cashfree) ---------- */
// Shared cart pricing used both to size the payment-gateway charge and, again, to record the
// final order — so a race (price/stock/coupon changing mid-checkout) can never let the two drift apart.
async function computeCartPricing(d, store, env) {
  const pinErr = pinBlockedError(store, d && d.pin);
  if (pinErr) return { error: pinErr };
  const prods = new Map((store.products || []).map((x) => [x.id, x]));
  const items = [];
  for (const it of (d.items || [])) {
    const qty = Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1));
    const pr = prods.get(it.id);
    const price = pr ? Number(pr.price) : Number(it.price);
    if (!pr && !store.products) { /* store not published yet — accept browser price */ }
    else if (!pr) return { error: `“${String(it.name || it.id).slice(0, 40)}” is no longer available.` };
    if (pr && pr.active === false) return { error: `“${String(pr.name || it.id).slice(0, 40)}” is currently unavailable.` };
    if (!(price > 0)) return { error: "A product in your basket has no price." };
    if (pr && Number(pr.stock || 0) < qty) return { error: `Only ${Math.max(0, Number(pr.stock || 0))} of “${String(pr.name || it.id).slice(0, 40)}” is left in stock.` };
    items.push({ id: String(it.id), name: pr ? pr.name : String(it.name || "").slice(0, 80), price, qty, art: pr ? pr.art : it.art || "", img: pr && pr.img && pr.img.startsWith("img:") ? pr.img : "" });
  }
  if (!items.length) return { error: "Your basket is empty." };
  const s = store.settings || {};
  const sub = items.reduce((x, i) => x + i.price * i.qty, 0);
  let off = 0, ship = sub >= (s.freeShipAbove ?? 499) ? 0 : (s.shipFee ?? 59), coupon = "";
  if (d.coupon) {
    const code = String(d.coupon).trim().toUpperCase();
    const c = (store.coupons || []).find((k) => k && String(k.code || "").toUpperCase() === code);
    if (!c) return { error: `“${code}” is not a valid coupon code.` };
    if (!c.active) return { error: `“${code}” is not active right now.` };
    if (sub < Number(c.min || 0)) return { error: `“${code}” works on orders of ${inr(c.min || 0)} or more.` };
    if (firstOrderOnly(c) && env && await hasPriorOrder(env, String(d.email || "").trim().toLowerCase())) return { error: `“${code}” is a one-time first-order offer and cannot be used again.` };
    coupon = String(c.code || code).toUpperCase();
    if (c.type === "percent") off = Math.round((sub * Number(c.value || 0)) / 100);
    if (c.type === "ship") ship = 0;
  }
  return { items, sub, off, ship, coupon, total: Math.max(0, sub - off + ship) };
}
async function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(orderId + "|" + paymentId));
    const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
    return hex === String(signature || "");
  } catch (e) { return false; }
}
async function razorpayOrderStatus(orderId, env) {
  try {
    const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
    const r = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, { headers: { authorization: `Basic ${auth}` } });
    if (!r.ok) return null;
    const data = await r.json();
    return { amountPaid: (data.amount_paid || 0) / 100, status: data.status };
  } catch (e) { return null; }
}
async function cashfreeOrderStatus(orderId, env) {
  try {
    const r = await fetch(`https://api.cashfree.com/pg/orders/${encodeURIComponent(orderId)}`, {
      headers: { "x-client-id": env.CASHFREE_APP_ID, "x-client-secret": env.CASHFREE_SECRET_KEY, "x-api-version": "2023-08-01" },
    });
    if (!r.ok) return null;
    const data = await r.json();
    return { amountPaid: data.order_status === "PAID" ? Number(data.order_amount) : 0, status: data.order_status, cfOrderId: data.cf_order_id };
  } catch (e) { return null; }
}

/* ---------- API ---------- */
async function api(req, env, url, ctx, internal = false) {
  const p = url.pathname.replace(/\/+$/, "");
  const m = req.method;
  if (!env.DATA) return bad("Storage is not connected yet (KV binding DATA missing).", 503);

  if (p === "/api/health") return json({ ok: true }); // no config detail for strangers

  /* admin-managed image upload. Files live in KV; store data only keeps /media/<id> URLs. */
  if (p === "/api/admin/media" && m === "POST") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    let d; try { d = await readJSON(req, MAX_MEDIA_JSON_BYTES); } catch { return bad("Image upload is too large or broken."); }
    let decoded; try { decoded = decodeDataUrl(d.dataUrl); } catch (e) { return bad(String(e && e.message || "Invalid image")); }
    const id = crypto.randomUUID();
    await env.DATA.put("media:" + id, decoded.bytes.buffer, { metadata: { contentType: decoded.type, createdAt: new Date().toISOString() } });
    return json({ ok: true, url: "/media/" + id });
  }
  if (p.startsWith("/api/admin/media/") && m === "DELETE") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    const id = p.slice("/api/admin/media/".length); if (!/^[A-Za-z0-9-]+$/.test(id)) return bad("Invalid media id.");
    await env.DATA.delete("media:" + id); return json({ ok: true });
  }

  /* public store */
  if (p === "/api/store" && m === "GET") {
    const s = await getStore(env);
    return json({ ok: true, store: publicViewStore(s), v: s ? s.updatedAt : null, mail: !!(env.MAIL && env.OWNER_EMAIL && env.FROM_EMAIL), admin: !!env.ADMIN_PASSWORD }, 200, { "cache-control": "no-cache" });
  }
  /* tiny "has anything changed?" check that visitors poll; cached 10s at the edge */
  if (p === "/api/version" && m === "GET") {
    const cache = typeof caches !== "undefined" ? caches.default : null;
    const ck = new Request(url.origin + "/api/version");
    if (cache) { const hit = await cache.match(ck); if (hit) return json(await hit.json()); }
    const v = (await env.DATA.get("ver")) || null;
    // edge keeps it 10s (saves KV reads); browsers must always ask again
    if (cache) await cache.put(ck, json({ ok: true, v }, 200, { "cache-control": "public, max-age=10" }));
    return json({ ok: true, v });
  }
  if (p === "/api/store" && m === "PUT") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    let body; try { body = await readJSON(req, MAX_STORE_BYTES); } catch { return bad("Store data is too large or broken."); }
    const pub = publicStore(body);
    if (!Array.isArray(pub.products)) return bad("Store data is missing products.");
    const oldStore = await getStore(env);
    await env.DATA.put("store", JSON.stringify(pub));
    await env.DATA.put("ver", pub.updatedAt);
    try { await deleteUnreferencedOldMedia(env, oldStore, pub); } catch (e) {}
    if (typeof caches !== "undefined") { try { await caches.default.delete(new Request(url.origin + "/api/version")); } catch (e) {} }
    return json({ ok: true, updatedAt: pub.updatedAt });
  }
  if (p === "/api/admin/check" && m === "POST") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    return json({ ok: true });
  }

  /* coupon validation — used by checkout before the customer proceeds to payment */
  if (p === "/api/coupons/validate" && m === "POST") {
    if (await limited(env, req, "coupon", 20, 600)) return bad("Too many coupon tries. Please wait a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the coupon request."); }
    const store = (await getStore(env)) || {};
    const code = String(d.code || "").trim().toUpperCase();
    const coupon = (store.coupons || []).find((c) => c && String(c.code || "").toUpperCase() === code);
    if (!code) return bad("Please enter a coupon code.");
    if (!coupon) return bad(`“${code}” is not a valid coupon code.`);
    if (!coupon.active) return bad(`“${code}” is not active right now.`);
    const sub = Math.max(0, Number(d.subtotal || 0));
    if (sub < Number(coupon.min || 0)) return bad(`“${code}” works on orders of ${inr(coupon.min || 0)} or more.`);
    if (firstOrderOnly(coupon)) {
      const email = String(d.email || "").trim().toLowerCase();
      if (!RULES.email(email)) return bad("Enter your delivery email before applying this first-order coupon.");
      if (await hasPriorOrder(env, email)) return bad(`“${code}” is a one-time first-order offer and cannot be used again.`);
    }
    return json({ ok: true, code: coupon.code, type: coupon.type, value: Number(coupon.value || 0), min: Number(coupon.min || 0), firstOrderOnly: firstOrderOnly(coupon) });
  }

  /* verified customer account sync — no Supabase schema/table changes required */
  if (p === "/api/account/sync" && m === "POST") {
    if (await limited(env, req, "account-sync", 30, 600)) return bad("Too many account sync requests. Please try again shortly.", 429);
    const user = await supabaseUserFromRequest(req);
    if (!user) return bad("Your sign-in session could not be verified. Please sign in again.", 401);
    const account = await rememberRegisteredAccount(env, user);
    return json({ ok: true, account });
  }

  /* Mobile-number sign-in stays server-side: the browser never receives the
     account email for a phone number (that lookup used to run against Supabase
     profiles directly and depended entirely on RLS being configured right). */
  if (p === "/api/auth/phone-signin" && m === "POST") {
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that request."); }
    const phone = String(d.phone || "").replace(/[^0-9]/g, "").slice(-10);
    const generic = "That mobile number or password is not right";
    if (!RULES.phone(phone) || !d.pass) return bad(generic, 401);
    if (await limited(env, req, "phonesignin", 8, 600) || await limitedKey(env, "rl:phonesignin:" + phone, 8, 600))
      return bad("Too many sign-in attempts. Please wait a few minutes.", 429);
    const lookupKey = env.SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY;
    let email = "";
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=email&phone=eq.${encodeURIComponent(phone)}&limit=1`,
        { headers: { apikey: lookupKey, authorization: "Bearer " + lookupKey } });
      if (r.ok) { const rows = await r.json(); email = String((rows && rows[0] && rows[0].email) || "").trim().toLowerCase(); }
    } catch (e) {}
    if (!RULES.email(email)) return bad(generic, 401);
    try {
      const body = { email, password: String(d.pass) };
      if (d.captchaToken) body.gotrue_meta_security = { captcha_token: String(d.captchaToken) };
      const r = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
        method: "POST", headers: { apikey: SUPABASE_ANON_KEY, "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.access_token || !data.refresh_token) return bad(generic, 401);
      return json({ ok: true, session: { access_token: data.access_token, refresh_token: data.refresh_token } });
    } catch (e) { return bad("Sign-in is temporarily unavailable. Please try again shortly.", 502); }
  }

  /* orders */
  if (p === "/api/payment/razorpay/order" && m === "POST") {
    if (await limited(env, req, "payorder", 20, 600)) return bad("Too many attempts. Please try again in a few minutes.", 429);
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return bad("Online payment is not configured yet.", 503);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the request."); }
    const store = (await getStore(env)) || {};
    if (!paymentEnabled(store, "Razorpay")) return bad("Online payment is not available right now. Please choose another payment method.", 409);
    const pricing = await computeCartPricing(d, store, env);
    if (pricing.error) return bad(pricing.error);
    const amountPaise = Math.round(pricing.total * 100);
    if (amountPaise < 100) return bad("Order total is too small to pay online.");
    const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST", headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
      body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt: "go_" + Date.now(), notes: { email: String(d.email || "").slice(0, 80), source: "greenocean.co.in" } }),
    });
    if (!r.ok) return bad("Could not start payment. Please try again.", 502);
    const data = await r.json();
    await savePendingDraft(env, "Razorpay", data.id, d);
    return json({ ok: true, orderId: data.id, amount: data.amount, key: env.RAZORPAY_KEY_ID });
  }
  if (p === "/api/payment/cashfree/order" && m === "POST") {
    if (await limited(env, req, "payorder", 20, 600)) return bad("Too many attempts. Please try again in a few minutes.", 429);
    if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY) return bad("Online payment is not configured yet.", 503);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the request."); }
    const store = (await getStore(env)) || {};
    if (!paymentEnabled(store, "Cashfree")) return bad("Online payment is not available right now. Please choose another payment method.", 409);
    const pricing = await computeCartPricing(d, store, env);
    if (pricing.error) return bad(pricing.error);
    if (pricing.total < 1) return bad("Order total is too small to pay online.");
    if (!RULES.email(d.email)) return bad("A valid email is required.");
    if (!RULES.phone(d.phone)) return bad("A valid 10-digit mobile number is required.");
    const orderId = "go" + Date.now() + randomCode(6).toLowerCase();
    const r = await fetch("https://api.cashfree.com/pg/orders", {
      method: "POST",
      headers: { "x-client-id": env.CASHFREE_APP_ID, "x-client-secret": env.CASHFREE_SECRET_KEY, "x-api-version": "2023-08-01", "content-type": "application/json" },
      body: JSON.stringify({ order_id: orderId, order_amount: pricing.total, order_currency: "INR", order_note: "Green Ocean order for " + String(d.email).trim().toLowerCase().slice(0, 80),
        customer_details: { customer_id: "cust" + Date.now(), customer_phone: String(d.phone).replace(/[^0-9]/g, ""), customer_email: String(d.email).trim().toLowerCase() } }),
    });
    if (!r.ok) return bad("Could not start payment. Please try again.", 502);
    const data = await r.json();
    await savePendingDraft(env, "Cashfree", data.order_id, d);
    return json({ ok: true, orderId: data.order_id, sessionId: data.payment_session_id });
  }
  if (p === "/api/orders" && m === "POST") {
    if (!internal && await limited(env, req, "order", 10, 600)) return bad("Too many orders from this connection. Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the order."); }
    if (d.website) return json({ ok: true, id: "0" }); // honeypot
    const errs = [];
    if (!RULES.name(d.name)) errs.push("name"); if (!RULES.phone(d.phone)) errs.push("phone"); if (!RULES.email(d.email)) errs.push("email");
    if (!RULES.text(d.address, 10, 300)) errs.push("address"); if (!RULES.pin(d.pin)) errs.push("pin"); if (!RULES.text(d.city, 2, 60)) errs.push("city");
    if (!Array.isArray(d.items) || !d.items.length || d.items.length > 50) errs.push("items");
    if (errs.length) return bad("Please check: " + errs.join(", "));
    // Only real, verifiable payment routes exist. A bare "UPI"/"Card" label from
    // the API used to create an unpaid order that looked paid.
    if (!["COD", "Razorpay", "Cashfree"].includes(d.pay)) return bad("Please choose Cash on Delivery or online payment.");
    const orderStore0 = (await getStore(env)) || {};
    if (d.pay === "COD" && !paymentEnabled(orderStore0, "COD")) return bad("Cash on Delivery is not available right now. Please pay online.", 409);
    let codConfirmation = "";
    if (d.pay === "COD" && !internal) {
      const phoneDigits = String(d.phone).replace(/[^0-9]/g, "").slice(-10);
      if (await limited(env, req, "cod", 5, 3600)) return bad("Too many Cash on Delivery orders from this connection. Please try again later or pay online.", 429);
      const codDayKey = `codcount:${phoneDigits}:${todayIST()}`;
      const codToday = parseInt((await env.DATA.get(codDayKey)) || "0", 10);
      if (codToday >= 3) return bad("This mobile number already has 3 Cash on Delivery orders today. Please pay online or contact us.", 429);
      const ts = await verifyTurnstile(env, d.turnstileToken, req);
      if (ts.configured && !ts.ok) return bad("Please complete the security check and try again.");
      // No captcha secret configured yet: the order is taken but flagged so the
      // owner confirms by phone/WhatsApp before dispatch (and it auto-cancels
      // after 72 hours unconfirmed, releasing the reserved stock).
      codConfirmation = ts.ok ? "captcha-verified" : "pending";
    }
    const orderEmail0 = String(d.email).trim().toLowerCase();
    let paymentInfo = null;
    if (d.pay === "Razorpay") {
      if (!env.RAZORPAY_KEY_SECRET || !d.razorpay_order_id || !d.razorpay_payment_id || !d.razorpay_signature) return bad("Payment details missing.");
      const sigOk = await verifyRazorpaySignature(d.razorpay_order_id, d.razorpay_payment_id, d.razorpay_signature, env.RAZORPAY_KEY_SECRET);
      if (!sigOk) return bad("Payment verification failed. If money was deducted, it will be auto-refunded within a few days; contact us if it isn't.");
      const info = await razorpayOrderStatus(d.razorpay_order_id, env);
      if (!info || !(info.amountPaid > 0)) return bad("Payment could not be confirmed. Please try again or contact us if money was deducted.");
      paymentInfo = { gateway: "Razorpay", ref: d.razorpay_payment_id, orderRef: d.razorpay_order_id, amountPaid: info.amountPaid };
    } else if (d.pay === "Cashfree") {
      if (!env.CASHFREE_SECRET_KEY || !d.cashfree_order_id) return bad("Payment details missing.");
      const info = await cashfreeOrderStatus(d.cashfree_order_id, env);
      if (!info || info.status !== "PAID" || !(info.amountPaid > 0)) return bad("Payment could not be confirmed. Please try again or contact us if money was deducted.");
      paymentInfo = { gateway: "Cashfree", ref: info.cfOrderId || d.cashfree_order_id, orderRef: d.cashfree_order_id, amountPaid: info.amountPaid };
    }
    if (paymentInfo) {
      // one payment can only ever create one order (stops replay), and a repeated submit just returns the same order
      const prior = await env.DATA.get("pay:" + paymentInfo.gateway + ":" + paymentInfo.ref);
      if (prior) {
        const ex = await findOrder(env, prior);
        if (ex && String(ex.order.email || "").toLowerCase() === orderEmail0) {
          const o2 = ex.order;
          return json({ ok: true, id: o2.id, total: o2.total, subtotal: o2.subtotal, discount: o2.discount, delivery: o2.delivery, coupon: o2.coupon, ownerMailed: false, customerMailed: false, duplicate: true });
        }
        return bad("This payment has already been used for another order.");
      }
    }
    // If money was taken but the order can't be created (stock/coupon/price changed), never lose track of it.
    const failOrder = async (msg) => {
      if (!paymentInfo) return bad(msg);
      await env.DATA.put("payfail:" + Date.now() + ":" + paymentInfo.ref, JSON.stringify({ ...paymentInfo, email: orderEmail0, phone: String(d.phone), name: String(d.name), reason: msg, at: new Date().toISOString() }));
      ctx.waitUntil(mailOwner(env, { subject: `⚠️ Payment received but order NOT created — ${paymentInfo.ref}`,
        text: `${paymentInfo.gateway} payment ${paymentInfo.ref} of ${inr(paymentInfo.amountPaid)} from ${d.name} (${orderEmail0}, ${d.phone}) could not become an order: ${msg}`,
        html: shell("Payment received, order not created", `<table style="width:100%;font-size:14px">${row("Gateway", paymentInfo.gateway)}${row("Payment ref", paymentInfo.ref)}${row("Amount", inr(paymentInfo.amountPaid))}${row("Customer", String(d.name))}${row("Email", orderEmail0)}${row("Mobile", String(d.phone))}${row("Why", msg)}</table><p style="font-size:14px;line-height:1.6">Please refund this payment from your ${esc(paymentInfo.gateway)} dashboard or contact the customer.</p>`, env) }).catch(() => {}));
      return bad(msg + " Your payment was received, our team has been alerted and will refund or contact you shortly.");
    };
    const store = orderStore0;
    const pinErr = pinBlockedError(store, d.pin);
    if (pinErr) return await failOrder(pinErr);
    if (paymentInfo && !paymentEnabled(store, d.pay)) return await failOrder("This payment method was switched off by the store.");
    const prods = new Map((store.products || []).map((x) => [x.id, x]));
    const items = [];
    for (const it of d.items) {
      const qty = Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1));
      const pr = prods.get(it.id);
      // price always comes from the published store, never from the browser
      const price = pr ? Number(pr.price) : Number(it.price);
      if (!pr && !store.products) { /* store not published yet — accept browser price */ }
      else if (!pr) return await failOrder(`“${String(it.name || it.id).slice(0, 40)}” is no longer available.`);
      if (pr && pr.active === false) return await failOrder(`“${String(pr.name || it.id).slice(0, 40)}” is currently unavailable.`);
      if (!(price > 0)) return await failOrder("A product in your basket has no price.");
      if (pr && Number(pr.stock || 0) < qty) return await failOrder(`Only ${Math.max(0, Number(pr.stock || 0))} of “${String(pr.name || it.id).slice(0, 40)}” is left in stock.`);
      items.push({ id: String(it.id), name: pr ? pr.name : String(it.name || "").slice(0, 80), price, qty, art: pr ? pr.art : it.art || "", img: pr && pr.img && pr.img.startsWith("img:") ? pr.img : "" });
    }
    const s = store.settings || {};
    const sub = items.reduce((x, i) => x + i.price * i.qty, 0);
    let off = 0, ship = sub >= (s.freeShipAbove ?? 499) ? 0 : (s.shipFee ?? 59), coupon = "";
    if (d.coupon) {
      const code = String(d.coupon).trim().toUpperCase();
      const c = (store.coupons || []).find((k) => k && String(k.code || "").toUpperCase() === code);
      if (!c) return await failOrder(`“${code}” is not a valid coupon code.`);
      if (!c.active) return await failOrder(`“${code}” is not active right now.`);
      if (sub < Number(c.min || 0)) return await failOrder(`“${code}” works on orders of ${inr(c.min || 0)} or more.`);
      if (firstOrderOnly(c) && await hasPriorOrder(env, String(d.email).trim().toLowerCase())) return await failOrder(`“${code}” is a one-time first-order offer and cannot be used again.`);
      coupon = String(c.code || code).toUpperCase();
      if (c.type === "percent") off = Math.round((sub * Number(c.value || 0)) / 100);
      if (c.type === "ship") ship = 0;
    }
    const computedTotal = sub - off + ship;
    // Underpaid (cart changed after the payment was sized, or a tampered cart) => no order, owner alerted.
    if (paymentInfo && paymentInfo.amountPaid < computedTotal - 1) return await failOrder(`The order total is ${inr(computedTotal)} but ${inr(paymentInfo.amountPaid)} was paid.`);
    const total = computedTotal;
    const overpaid = !!paymentInfo && paymentInfo.amountPaid > computedTotal + 1;
    const id = await uniqueOrderId(env); // GO + FY year + 6 random digits, uniqueness-checked
    const createdAt = new Date().toISOString();
    const verifiedUser = await supabaseUserFromRequest(req);
    const orderEmail = String(d.email).trim().toLowerCase();
    const accountRegistered = !!(verifiedUser && verifiedUser.email === orderEmail);
    if (accountRegistered) await rememberRegisteredAccount(env, verifiedUser);
    const order = { id, name: String(d.name).trim(), phone: String(d.phone).replace(/[^0-9]/g, ""), email: orderEmail,
      address: `${String(d.address).trim()}, ${String(d.city).trim()} ${String(d.pin).trim()}`, items, subtotal: sub, discount: off, delivery: ship,
      total, coupon, pay: d.pay, codConfirmation, note: String(d.note || "").slice(0, 200),
      via: d.via === "WhatsApp" ? "WhatsApp" : "Website", status: "Processing", fulfillmentStatus: "Unfulfilled", courier: "", awb: "", trackingUrl: "", adminNote: overpaid ? `Customer paid ${inr(paymentInfo.amountPaid)} but the order total is ${inr(computedTotal)} — refund the difference.` : (codConfirmation === "pending" ? "COD — confirm with customer before dispatch." : ""),
      payment: paymentInfo || undefined,
      accountRegistered, accountId: accountRegistered ? verifiedUser.id : "",
      stockRestored: false, refundStatus: "", returnStatus: "", date: todayIST(), createdAt, events: [{ status: "Processing", note: "Order received", at: createdAt }] };
    if (paymentInfo) await env.DATA.put("pay:" + paymentInfo.gateway + ":" + paymentInfo.ref, id);
    const orderKey = "order:" + order.createdAt + ":" + id;
    await env.DATA.put(orderKey, JSON.stringify(order));
    await env.DATA.put("orderid:" + id, orderKey);
    await env.DATA.put("ordered:" + order.email, "1");
    if (d.pay === "COD") {
      const codDayKey = `codcount:${order.phone.slice(-10)}:${todayIST()}`;
      const codToday = parseInt((await env.DATA.get(codDayKey)) || "0", 10);
      await env.DATA.put(codDayKey, String(codToday + 1), { expirationTtl: 36 * 3600 });
    }
    if (paymentInfo) { try { await env.DATA.delete(`pending:${paymentInfo.gateway}:${paymentInfo.orderRef}`); } catch (e) {} }
    // Inventory is reserved immediately when the order is accepted.
    const LOW_STOCK_AT = 5;
    const lowStockNow = [];
    if (Array.isArray(store.products)) {
      const logs = [];
      for (const it of items) {
        const pr = store.products.find((x) => x.id === it.id); if (!pr) continue;
        const before = Number(pr.stock || 0), after = Math.max(0, before - it.qty); pr.stock = after;
        logs.push({ productId: pr.id, productName: pr.name, before, after, reason: "Website order", ref: id, actor: "system" });
        if (before > LOW_STOCK_AT && after <= LOW_STOCK_AT) lowStockNow.push({ name: pr.name, stock: after });
      }
      await saveStore(env, store, url.origin);
      await Promise.all(logs.map((x) => logInventory(env, x)));
    }
    if (lowStockNow.length) ctx.waitUntil(mailOwner(env, {
      subject: `⚠️ Low stock: ${lowStockNow.map((p) => p.name).join(", ")}`,
      text: lowStockNow.map((p) => `${p.name}: ${p.stock} left`).join("\n"),
      html: shell("Low stock alert", `<p style="font-size:15px;line-height:1.6">These items just dropped to ${LOW_STOCK_AT} or fewer after order ${id}:</p><table style="width:100%;font-size:14px">${lowStockNow.map((p) => row(p.name, p.stock + " left")).join("")}</table><p style="font-size:14px;color:#6B7A72;margin-top:14px">Update stock from Admin → Inventory once you've restocked.</p>`, env),
    }).catch(() => {}));
    /* Guest order → auto-account (see ensureGuestAccount). Runs after the
       order is safely saved and can never fail the order. The password, when
       a new account was created, goes only into the customer email below. */
    let autoAccount = { state: accountRegistered ? "signed-in" : "skipped" };
    if (!accountRegistered) {
      autoAccount = await ensureGuestAccount(env, { email: order.email, name: order.name, phone: order.phone, address: order.address });
      if (autoAccount.state === "created" || autoAccount.state === "existing") {
        order.accountRegistered = true;
        if (autoAccount.userId) order.accountId = autoAccount.userId;
        try { await env.DATA.put(orderKey, JSON.stringify(order)); } catch (e) {}
      }
    }
    const accountSection = autoAccount.state === "created"
      ? `<div style="background:#EFF6F1;border:1px solid #CFE3D6;border-radius:10px;padding:16px;margin:16px 0">
          <p style="font-size:15px;line-height:1.6;margin:0 0 8px"><b>Your Green Ocean account is ready 🌿</b></p>
          <p style="font-size:14px;line-height:1.65;margin:0 0 8px">We have created an account for you so this order is never lost — sign in any time to see your orders and track delivery, even if you forget the order ID.</p>
          <table style="width:100%;font-size:14px">${row("Sign-in email", order.email)}${row("Password", autoAccount.password)}</table>
          <p style="font-size:14px;line-height:1.65;margin:8px 0 0">Please change this password after your first sign-in. We will never ask for your password on phone or WhatsApp.</p>
          <p style="margin:12px 0 0"><a href="${url.origin}/#/login" style="display:inline-block;background:#0F4632;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px">Sign in to see your order</a>
          <a href="${url.origin}/#/track?id=${encodeURIComponent(id)}" style="display:inline-block;margin-left:8px;color:#14532d;font-weight:700;text-decoration:none">Track this order</a></p></div>`
      : autoAccount.state === "existing"
      ? `<p style="font-size:14px;line-height:1.65;margin:14px 0">This order is saved to your Green Ocean account. <a href="${url.origin}/#/login" style="color:#14532d;font-weight:700;text-decoration:none">Sign in</a> any time to see your orders and track delivery — or <a href="${url.origin}/#/track?id=${encodeURIComponent(id)}" style="color:#14532d;font-weight:700;text-decoration:none">track this order</a> without signing in.</p>`
      : "";
    const lines = items.map((i) => `<tr><td style="padding:6px 0">${esc(i.name)} × ${i.qty}</td><td style="padding:6px 0;text-align:right">${inr(i.price * i.qty)}</td></tr>`).join("");
    const table = `<table style="width:100%;border-collapse:collapse;font-size:14px">${lines}
      <tr><td style="padding:6px 0;color:#6B7A72">Delivery</td><td style="text-align:right">${ship ? inr(ship) : "Free"}</td></tr>
      ${off ? `<tr><td style="padding:6px 0;color:#6B7A72">Discount (${esc(coupon)})</td><td style="text-align:right">− ${inr(off)}</td></tr>` : ""}
      <tr><td style="padding:10px 0;font-weight:bold;border-top:1px solid #E2E7E3">Total</td><td style="text-align:right;font-weight:bold;border-top:1px solid #E2E7E3">${inr(order.total)}</td></tr></table>`;
    const [ownerMail, custMail] = await Promise.all([
      mailOwner(env, {
        subject: `🛒 New order ${id} — ${order.name} — ${inr(order.total)}`, replyTo: order.email,
        text: `New order ${id}\n${order.name}, ${order.phone}, ${order.email}\n${order.address}\n\n${items.map((i) => `${i.name} x ${i.qty} = ${inr(i.price * i.qty)}`).join("\n")}\nTotal ${inr(order.total)} (${order.pay})`,
        html: shell(`New order ${id}`, `<table style="width:100%;font-size:14px">${row("Customer", order.name)}${row("Mobile", order.phone)}${row("Email", order.email)}${row("Address", order.address)}${row("Payment", order.pay)}${row("Came via", order.via)}${order.note ? row("Gift note", order.note) : ""}</table><hr style="border:0;border-top:1px solid #E2E7E3;margin:14px 0">${table}`, env),
      }),
      mailCustomer(env, { to: order.email, name: order.name, subject: `Thank you, ${order.name.split(" ")[0]}! Your Green Ocean order ${id} is received 🌿`,
        html: shell(`Thank you, ${order.name.split(" ")[0]}! 🌿`, `<p style="font-size:15px;line-height:1.6">We have received your order and our nursery team is already picking the healthiest plants for you. Your payment method is <b>${esc(order.pay)}</b>. We will contact you on <b>${esc(order.phone)}</b> only if we need to confirm a delivery detail.</p>${table}<p style="margin:14px 0"><a href="${url.origin}/invoice/${encodeURIComponent(id)}?email=${encodeURIComponent(order.email)}&phone=${encodeURIComponent(order.phone.slice(-4))}" style="color:#14532d;font-weight:700;text-decoration:none">📄 Download your invoice</a></p><p style="font-size:14px;color:#6B7A72;margin-top:14px">Delivering to: ${esc(order.address)}</p>${accountSection}<p style="font-size:14px;line-height:1.6">Questions? Just reply to this email.<br>— Team Green Ocean</p>`, env) }),
    ]);
    // Only flags go back to the browser — never the password.
    return json({ ok: true, id, total: order.total, subtotal: sub, discount: off, delivery: ship, coupon, ownerMailed: ownerMail.sent, customerMailed: custMail.sent,
      accountCreated: autoAccount.state === "created", accountLinked: autoAccount.state === "existing" });
  }



  /* Payment webhooks: if the customer paid but the browser closed before the
     order was created, the gateway tells us here and we create the order from
     the checkout draft saved when the gateway order was made. Idempotent: the
     pay:<gateway>:<ref> record in /api/orders makes replays return the same order. */
  if (p === "/api/webhooks/razorpay" && m === "POST") {
    if (!env.RAZORPAY_WEBHOOK_SECRET) return bad("Webhook not configured.", 503);
    const raw = await req.text();
    const expected = await hmacHex(env.RAZORPAY_WEBHOOK_SECRET, raw);
    if (!safeEqual(String(req.headers.get("x-razorpay-signature") || ""), expected)) return bad("Invalid signature.", 401);
    let evt; try { evt = JSON.parse(raw || "{}"); } catch { return bad("Bad payload."); }
    const pay = evt && evt.payload && evt.payload.payment && evt.payload.payment.entity;
    if (!["payment.captured", "order.paid"].includes(evt.event) || !pay || !pay.id || !pay.order_id) return json({ ok: true, ignored: true });
    if (await env.DATA.get("pay:Razorpay:" + pay.id)) return json({ ok: true, duplicate: true });
    const draft = await env.DATA.get("pending:Razorpay:" + pay.order_id, "json");
    if (!draft) {
      await env.DATA.put("payfail:" + Date.now() + ":" + pay.id, JSON.stringify({ gateway: "Razorpay", ref: pay.id, orderRef: pay.order_id, amountPaid: (pay.amount || 0) / 100, reason: "Webhook: no checkout draft found", at: new Date().toISOString() }));
      ctx.waitUntil(mailOwner(env, { subject: `⚠️ Razorpay payment ${pay.id} received but no order draft found`,
        text: `Razorpay payment ${pay.id} of ${inr((pay.amount || 0) / 100)} (order ${pay.order_id}) arrived by webhook but no checkout details were saved. Please check the Razorpay dashboard and contact/refund the customer.`,
        html: shell("Payment received, order not created", `<p style="font-size:14px;line-height:1.6">Razorpay payment <b>${esc(pay.id)}</b> of ${inr((pay.amount || 0) / 100)} arrived but no checkout details were saved for it. Please check the Razorpay dashboard and contact or refund the customer.</p>`, env) }).catch(() => {}));
      return json({ ok: true, orphan: true });
    }
    const signature = await hmacHex(env.RAZORPAY_KEY_SECRET || "", pay.order_id + "|" + pay.id);
    const inner = new Request(url.origin + "/api/orders", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...draft, pay: "Razorpay", razorpay_order_id: pay.order_id, razorpay_payment_id: pay.id, razorpay_signature: signature }) });
    const res = await api(inner, env, new URL(url.origin + "/api/orders"), ctx, true);
    return res.status >= 500 ? res : json({ ok: true });
  }
  if (p === "/api/webhooks/cashfree" && m === "POST") {
    const secret = env.CASHFREE_WEBHOOK_SECRET || env.CASHFREE_SECRET_KEY;
    if (!secret) return bad("Webhook not configured.", 503);
    const raw = await req.text();
    const ts = String(req.headers.get("x-webhook-timestamp") || "");
    const expected = await hmacB64(secret, ts + raw);
    if (!ts || !safeEqual(String(req.headers.get("x-webhook-signature") || ""), expected)) return bad("Invalid signature.", 401);
    let evt; try { evt = JSON.parse(raw || "{}"); } catch { return bad("Bad payload."); }
    const data = (evt && evt.data) || {};
    const cfOrder = data.order || {}, cfPay = data.payment || {};
    const paid = cfPay.payment_status === "SUCCESS" || cfOrder.order_status === "PAID" || evt.type === "PAYMENT_SUCCESS_WEBHOOK";
    if (!paid || !cfOrder.order_id) return json({ ok: true, ignored: true });
    const draft = await env.DATA.get("pending:Cashfree:" + cfOrder.order_id, "json");
    if (!draft) {
      const info = await cashfreeOrderStatus(cfOrder.order_id, env);
      if (info && await env.DATA.get("pay:Cashfree:" + (info.cfOrderId || cfOrder.order_id))) return json({ ok: true, duplicate: true });
      await env.DATA.put("payfail:" + Date.now() + ":" + cfOrder.order_id, JSON.stringify({ gateway: "Cashfree", ref: String(cfPay.cf_payment_id || cfOrder.order_id), orderRef: cfOrder.order_id, amountPaid: Number(cfOrder.order_amount || 0), reason: "Webhook: no checkout draft found", at: new Date().toISOString() }));
      ctx.waitUntil(mailOwner(env, { subject: `⚠️ Cashfree payment for ${cfOrder.order_id} received but no order draft found`,
        text: `Cashfree order ${cfOrder.order_id} of ${inr(cfOrder.order_amount || 0)} was paid but no checkout details were saved. Please check the Cashfree dashboard and contact/refund the customer.`,
        html: shell("Payment received, order not created", `<p style="font-size:14px;line-height:1.6">Cashfree order <b>${esc(cfOrder.order_id)}</b> of ${inr(cfOrder.order_amount || 0)} was paid but no checkout details were saved. Please check the Cashfree dashboard and contact or refund the customer.</p>`, env) }).catch(() => {}));
      return json({ ok: true, orphan: true });
    }
    const inner = new Request(url.origin + "/api/orders", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...draft, pay: "Cashfree", cashfree_order_id: cfOrder.order_id }) });
    const res = await api(inner, env, new URL(url.origin + "/api/orders"), ctx, true);
    return res.status >= 500 ? res : json({ ok: true });
  }

  /* signed-in browser order refresh */
  if (p === "/api/orders/status" && m === "POST") {
    if (await limited(env, req, "orderstatus", 30, 600)) return bad("Too many requests. Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that request."); }
    const email = String(d.email || "").trim().toLowerCase(), ids = Array.isArray(d.ids) ? d.ids.slice(0, 30).map(String) : [];
    if (!RULES.email(email) || !ids.length) return bad("Account email and order numbers are required.");
    const phones = (d.phones && typeof d.phones === "object") ? d.phones : {};
    const out = [];
    for (const id of ids) {
      const found = await findOrder(env, id); if (!found) continue;
      if (!await orderOwnership(req, env, found.order, email, phones[id] || d.phoneLast4)) continue;
      out.push({ ...found.order, _key: undefined });
    }
    return json({ ok: true, orders: out });
  }

  /* signed-in customer's full order history, from the server — so orders
     show on any phone after login, not only in the browser that ordered.
     Ownership is the verified Supabase token; the email comes from the token,
     never from the request body. */
  if (p === "/api/orders/mine" && m === "POST") {
    if (await limited(env, req, "ordermine", 30, 600)) return bad("Too many requests. Please try again in a few minutes.", 429);
    const user = await supabaseUserFromRequest(req);
    if (!user || !user.email) return bad("Please sign in to see your orders.", 401);
    const email = String(user.email).trim().toLowerCase();
    const out = [];
    let cursor;
    do {
      const l = await env.DATA.list({ prefix: "order:", limit: 1000, ...(cursor ? { cursor } : {}) });
      for (const k of l.keys) {
        const order = await env.DATA.get(k.name, "json");
        if (order && String(order.email || "").trim().toLowerCase() === email) {
          const { adminNote, payment, ...safe } = order;
          out.push(safe);
        }
      }
      if (l.list_complete) break;
      cursor = l.cursor;
    } while (cursor);
    out.sort((a, b) => String(b.createdAt || b.date || "").localeCompare(String(a.createdAt || a.date || "")));
    return json({ ok: true, orders: out.slice(0, 50) });
  }

  /* guest order tracking: order id + the mobile number used at checkout
     (full number, or its last 4 digits). Rate-limited per connection and per
     order id; the reply carries status only — no email, no full address. */
  if (p === "/api/orders/track" && m === "POST") {
    if (await limited(env, req, "ordertrack", 10, 600)) return bad("Too many tracking tries. Please wait a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that request."); }
    const id = String(d.id || "").trim().toUpperCase();
    const phone = String(d.phone || "").replace(/[^0-9]/g, "");
    const generic = "We could not find an order with that order ID and mobile number. Please check both and try again.";
    if (!/^[A-Z0-9-]{4,40}$/.test(id) || !(phone.length === 4 || phone.length >= 10)) return bad(generic, 404);
    if (await limitedKey(env, "rl:ordertrack:" + id, 10, 600)) return bad("Too many tracking tries for this order. Please wait a few minutes.", 429);
    const found = await findOrder(env, id);
    if (!found) return bad(generic, 404);
    const o = found.order;
    const orderPhone = String(o.phone || "").replace(/[^0-9]/g, "");
    const phoneOk = phone.length === 4
      ? orderPhone.slice(-4) === phone
      : orderPhone.slice(-10) === phone.slice(-10);
    if (!phoneOk) return bad(generic, 404);
    return json({ ok: true, order: {
      id: o.id, status: o.status, date: o.date, createdAt: o.createdAt || "",
      items: (o.items || []).map((i) => ({ name: i.name, qty: i.qty, price: i.price })),
      total: o.total, pay: o.pay, courier: o.courier || "", awb: o.awb || "",
      trackingUrl: safeStoredUrl(o.trackingUrl || "", false) === "#/shop" ? "" : (o.trackingUrl || ""),
      events: (o.events || []).map((e) => ({ status: e.status, at: e.at })),
    } });
  }

  /* customer order cancellation — only before shipment */
  if (p === "/api/orders/cancel" && m === "POST") {
    if (await limited(env, req, "cancel", 8, 600)) return bad("Too many requests. Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that request."); }
    const id = String(d.id || "").trim(), email = String(d.email || "").trim().toLowerCase();
    if (!id || !RULES.email(email)) return bad("Order number and account email are required.");
    const found = await findOrder(env, id); if (!found) return bad("Order not found.", 404);
    const order = found.order;
    if (!await orderOwnership(req, env, order, email, d.phoneLast4)) return bad("This order does not match that account.", 403);
    if (!["Processing", "Packed"].includes(order.status)) return bad("This order can no longer be cancelled online. Please contact support.");
    const store = await getStore(env);
    if (store && Array.isArray(store.products) && !order.stockRestored) {
      const logs = [];
      for (const it of order.items || []) {
        const pr = store.products.find((x) => x.id === it.id); if (!pr) continue;
        const before = Number(pr.stock || 0), after = before + Number(it.qty || 0); pr.stock = after;
        logs.push({ productId: pr.id, productName: pr.name, before, after, reason: "Customer cancellation", ref: order.id, actor: "customer" });
      }
      await saveStore(env, store, url.origin); await Promise.all(logs.map((x) => logInventory(env, x))); order.stockRestored = true;
    }
    order.status = "Cancelled"; order.cancelledAt = new Date().toISOString(); pushOrderEvent(order, "Cancelled", "Cancelled by customer");
    await env.DATA.put(found.key, JSON.stringify(order));
    await mailOrderUpdate(env, order, "Order cancelled", "Your order has been cancelled. Any reserved stock has been released.");
    return json({ ok: true, order });
  }

  /* customer return / refund request */
  if (p === "/api/returns" && m === "POST") {
    if (await limited(env, req, "return", 6, 900)) return bad("Too many return requests. Please try again later.", 429);
    let d; try { d = await readJSON(req, 400000); } catch { return bad("Could not read the return request."); }
    const orderId = String(d.orderId || "").trim(), email = String(d.email || "").trim().toLowerCase();
    if (!orderId || !RULES.email(email) || !RULES.text(d.reason, 2, 100) || !RULES.text(d.details, 8, 1600)) return bad("Please complete the return request.");
    const found = await findOrder(env, orderId); if (!found) return bad("Order not found.", 404);
    const order = found.order;
    if (!await orderOwnership(req, env, order, email, d.phoneLast4)) return bad("This order does not match that account.", 403);
    if (order.status !== "Delivered") return bad("A return can be requested after the order is delivered.");
    const delivered = new Date(order.deliveredAt || order.createdAt || order.date); const age = (Date.now() - delivered.getTime()) / 86400000;
    if (Number.isFinite(age) && age > 7.99) return bad("The 7-day return request window for this order has ended.");
    const selected = orderItemsAmount(order, d.items);
    if (!selected.items.length) return bad("Select at least one item from the order.");
    const existingList = await env.DATA.list({ prefix: "return:", limit: 1000 });
    for (const k of existingList.keys) { const r = await env.DATA.get(k.name, "json"); if (r && r.orderId === orderId && !["Rejected", "Closed"].includes(r.status)) return bad("A return request for this order is already open."); }
    const at = new Date().toISOString(), id = "RET" + todayIST().replace(/-/g, "").slice(2) + "-" + randomCode(8);
    const rr = { id, orderId, orderKey: found.key, name: order.name, email: order.email, phone: order.phone, items: selected.items,
      amount: selected.total, reason: String(d.reason).trim().slice(0, 100), details: String(d.details).trim().slice(0, 1600),
      preferred: ["Refund", "Replacement"].includes(d.preferred) ? d.preferred : "Refund", status: "Requested", resolution: "", adminNote: "",
      replacementStockCommitted: false, createdAt: at, updatedAt: at, date: todayIST(), events: [{ status: "Requested", at, note: "Customer submitted request" }] };
    const key = `return:${at}:${id}`; await env.DATA.put(key, JSON.stringify(rr));
    order.returnStatus = "Requested"; await env.DATA.put(found.key, JSON.stringify(order));
    await mailOwner(env, { subject: `↩️ Return request ${id} — order ${orderId}`, replyTo: order.email,
      text: `${rr.name} requested a ${rr.preferred.toLowerCase()} for ${orderId}.\nReason: ${rr.reason}\n${rr.details}`,
      html: shell(`Return request ${id}`, `<table style="width:100%;font-size:14px">${row("Order", orderId)}${row("Customer", rr.name)}${row("Preferred", rr.preferred)}${row("Reason", rr.reason)}${row("Requested value", inr(rr.amount))}</table><p style="white-space:pre-wrap;line-height:1.6">${esc(rr.details)}</p>`, env) });
    await mailCustomer(env, { to: rr.email, name: rr.name, subject: `We received your return request ${id}`,
      html: shell(`Return request received`, `<p style="font-size:15px;line-height:1.65">We received your request for order <b>${esc(orderId)}</b>. Our team will review it and update you by email.</p><p style="font-size:13px;color:#6B7A72">Request ${esc(id)} · ${esc(rr.preferred)} · ${inr(rr.amount)}</p>`, env) });
    return json({ ok: true, id, status: rr.status, amount: rr.amount });
  }

  /* contact */
  if (p === "/api/contact" && m === "POST") {
    if (await limited(env, req, "contact", 5, 600)) return bad("You have sent several messages already. Please wait a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the message."); }
    if (d.website) return json({ ok: true }); // honeypot
    if (!RULES.name(d.name) || !RULES.email(d.email) || !RULES.phone(d.phone) || !RULES.text(d.msg, 10, 3000)) return bad("Please fill every field correctly.");
    const msg = { id: crypto.randomUUID(), name: String(d.name).trim(), email: String(d.email).trim().toLowerCase(), phone: String(d.phone).replace(/[^0-9]/g, ""),
      msg: String(d.msg).trim(), date: todayIST(), createdAt: new Date().toISOString(), read: false };
    await env.DATA.put("msg:" + msg.createdAt + ":" + msg.id, JSON.stringify(msg));
    const first = msg.name.split(" ")[0];
    ctx.waitUntil(Promise.all([
      mailOwner(env, { subject: `✉️ Website message from ${msg.name}`, replyTo: msg.email,
        text: `${msg.name} (${msg.email}, ${msg.phone}) wrote:\n\n${msg.msg}`,
        html: shell(`New message from ${msg.name}`, `<table style="width:100%;font-size:14px">${row("Name", msg.name)}${row("Email", msg.email)}${row("Mobile", msg.phone)}</table><div style="background:#F1F7F3;border-radius:10px;padding:14px;margin-top:12px;font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(msg.msg)}</div><p style="font-size:13px;color:#6B7A72">Press Reply to answer ${esc(msg.name)} directly.</p>`, env) }),
      mailCustomer(env, { to: msg.email, name: msg.name, subject: `Thank you for writing to Green Ocean, ${first} 🌿`,
        html: shell(`Hi ${first}, we got your message 🌿`, `<p style="font-size:15px;line-height:1.6">Thank you for reaching out. A real person from our nursery will read it and reply within one working day.</p><div style="background:#F1F7F3;border-radius:10px;padding:14px;font-size:14px;color:#445;white-space:pre-wrap">${esc(msg.msg)}</div><p style="font-size:14px;line-height:1.6;margin-top:14px">Warm regards,<br>Team Green Ocean</p>`, env) }),
    ]).catch(()=>{}));
    return json({ ok: true });
  }

  /* newsletter */
  if (p === "/api/subscribe" && m === "POST") {
    if (await limited(env, req, "sub", 5, 600)) return bad("Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that."); }
    if (d.website) return json({ ok: true }); // honeypot
    if (!RULES.email(d.email)) return bad("Please enter a valid email.");
    const email = String(d.email).trim().toLowerCase();
    const key = "sub:" + email;
    if (await env.DATA.get(key)) return json({ ok: true, already: true });
    await env.DATA.put(key, JSON.stringify({ id: key, email, date: todayIST() }));
    return json({ ok: true });
  }

  /* reviews from customers wait for approval */
  if (p === "/api/reviews" && m === "POST") {
    if (await limited(env, req, "rev", 5, 600)) return bad("Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the review."); }
    if (d.website) return json({ ok: true }); // honeypot
    const rating = parseInt(d.rating, 10);
    if (!RULES.name(d.name) || !RULES.text(d.text, 3, 1000) || !(rating >= 1 && rating <= 5) || !RULES.text(d.product, 2, 80)) return bad("Please fill the review correctly.");
    const photo = String(d.photo || "");
    if (photo && (!/^data:image\/jpeg;base64,/i.test(photo) || photo.length > 160000)) return bad("That review photo is too large or is not a supported image.");
    const rv = { id: "r" + Date.now().toString(36), product: String(d.product), name: String(d.name).trim(), rating, text: String(d.text).trim(), ...(photo ? { photo } : {}), date: todayIST(), status: "Pending" };
    await env.DATA.put("rev:" + rv.id, JSON.stringify(rv));
    return json({ ok: true });
  }

  /* ---------- admin commerce ---------- */
  if (p.startsWith("/api/admin/")) {
    const denied = await adminGuard(req, env); if (denied) return denied;
    /* Full stored store for the signed-in admin only (all coupons + hidden
       customers). The public /api/store never contains these. */
    if (p === "/api/admin/store" && m === "GET") {
      const s = await getStore(env);
      /* Never echo legacy admin credentials back, even to the signed-in
         admin. Coupons (incl. secret ones) and hiddenCustomers are returned
         in full so publishing can never wipe them. */
      let store = s;
      if (s && s.settings && typeof s.settings === "object") {
        const { adminPass, adminEmail, ...settings } = s.settings;
        store = { ...s, settings };
      }
      return json({ ok: true, store, v: s ? s.updatedAt : null });
    }
    const grab = async (prefix, limit) => {
      const l = await env.DATA.list({ prefix, limit: 1000 });
      const keys = l.keys.map((k) => k.name).sort().reverse().slice(0, limit);
      const vals = await Promise.all(keys.map((k) => env.DATA.get(k, "json")));
      return vals.map((v, i) => v ? ({ ...v, _key: keys[i] }) : null).filter(Boolean);
    };
    if (p === "/api/admin/inbox" && m === "GET") {
      const [orders, messages, subscribers, reviews, returns, inventoryLogs] = await Promise.all([
        grab("order:", 400), grab("msg:", 200), grab("sub:", 1000), grab("rev:", 200), grab("return:", 250), grab("invlog:", 300)
      ]);
      return json({ ok: true, orders, messages, subscribers, reviews, returns, inventoryLogs });
    }
    if (p === "/api/admin/customers" && m === "GET") {
      const accounts = await grab("account:", 2000);
      const clean = accounts.map(({ _key, ...a }) => a).filter(a => a && a.registered && RULES.email(a.email));
      return json({ ok: true, emails: clean.map(a => String(a.email).toLowerCase()), accounts: clean });
    }
    /* Supabase Auth administration stays server-side; the service-role secret is never sent to the browser. */
    if (p === "/api/admin/auth-users" && m === "GET") {
      const result = await supabaseAdminUsers(env);
      return result.ok ? json({ ok: true, users: result.users }) : bad(result.error, result.status || 500);
    }
    /* Admin password reset: a fresh random password is set server-side and
       emailed ONLY to the customer. The admin never sees it — the response
       carries no password, and nothing is stored or logged. The email
       address comes from Supabase, never from the request body. */
    if (p === "/api/admin/customers/reset-password" && m === "POST") {
      if (await limited(env, req, "adminreset", 10, 3600)) return bad("Too many password resets. Please wait a while and try again.", 429);
      const body = await readJSON(req).catch(() => ({}));
      const uid = String(body.id || "").trim();
      if (!/^[A-Za-z0-9-]{20,80}$/.test(uid)) return bad("A valid Supabase user id is required.");
      if (!env.SUPABASE_SERVICE_ROLE_KEY) return bad("Add SUPABASE_SERVICE_ROLE_KEY as a Worker secret to reset customer passwords.", 503);
      if (!env.BREVO_API_KEY) return bad("Add BREVO_API_KEY as a Worker secret first — the new password is emailed to the customer, so it cannot be reset without email.", 503);
      if (await limitedKey(env, "rl:adminreset:" + uid, 3, 3600)) return bad("This customer's password was already reset recently. Please wait before resetting again.", 429);
      const key = env.SUPABASE_SERVICE_ROLE_KEY;
      const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
      let custEmail = "", custName = "";
      try {
        const gr = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(uid)}`, { headers });
        if (!gr.ok) return bad("Could not find that customer account.", 404);
        const gu = await gr.json();
        custEmail = String(gu.email || "").trim().toLowerCase();
        custName = String((gu.user_metadata && (gu.user_metadata.name || gu.user_metadata.full_name)) || custEmail.split("@")[0] || "Customer").slice(0, 80);
      } catch (e) { return bad("Could not reach Supabase Auth.", 502); }
      if (!RULES.email(custEmail)) return bad("That account has no valid email address.", 400);
      const password = strongPassword();
      try {
        const ur = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(uid)}`,
          { method: "PUT", headers, body: JSON.stringify({ password }) });
        if (!ur.ok) return bad("Could not reset that customer's password.", 502);
      } catch (e) { return bad("Could not reach Supabase Auth.", 502); }
      const mail = {
        to: custEmail, name: custName,
        subject: "Your Green Ocean password has been reset 🌿",
        html: shell("Your password has been reset", `<p style="font-size:15px;line-height:1.65">Hello ${esc(custName.split(" ")[0])}, as requested, we have reset the password for your Green Ocean account.</p>
          <table style="width:100%;font-size:14px">${row("Sign-in email", custEmail)}${row("New password", password)}</table>
          <p style="font-size:14px;line-height:1.65;margin:10px 0 0">Please sign in and change this password right away from your account page. If you did not ask for this reset, please contact us immediately. We will never ask for your password on phone or WhatsApp.</p>
          <p style="margin:14px 0 0"><a href="${url.origin}/#/login" style="display:inline-block;background:#0F4632;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px">Sign in to Green Ocean</a></p>`, env),
      };
      let sent = await mailCustomer(env, mail);
      if (!sent.sent) sent = await mailCustomer(env, mail); // one retry — the password is already changed
      const at = new Date().toISOString();
      await env.DATA.put(`adminlog:${at}:${crypto.randomUUID()}`, JSON.stringify({ at, action: "auth-reset-password", userId: uid, email: custEmail, actor: "admin", emailed: !!sent.sent }));
      if (!sent.sent) return bad("The password was reset but the email could not be sent. Ask the customer to use “Forgot password?” on the sign-in page.", 502);
      return json({ ok: true, action: "reset-password", emailed: true });
    }
    if (["block","unblock","delete"].some(a => p === `/api/admin/customers/${a}`) && m === "POST") {
      const action = p.split("/").pop(); const body = await readJSON(req).catch(() => ({}));
      const result = await supabaseAdminUserAction(env, body.id, action);
      if (!result.ok) return bad(result.error, result.status || 500);
      const at = new Date().toISOString();
      await env.DATA.put(`adminlog:${at}:${crypto.randomUUID()}`, JSON.stringify({ at, action: `auth-${action}`, userId: String(body.id || ""), email: String(body.email || ""), actor: "admin" }));
      return json({ ok: true, action });
    }
    if (p === "/api/admin/newsletter" && m === "GET") {
      const draft = (await env.DATA.get("campaign:draft", "json")) || { subject: "", body: "" };
      const campaigns = await grab("campaign:", 40);
      return json({ ok: true, draft, campaigns: campaigns.filter(x => x._key !== "campaign:draft").map(({_key,...x})=>x) });
    }
    if (p === "/api/admin/newsletter/draft" && m === "PUT") {
      const body = await readJSON(req).catch(() => ({})); const subject = String(body.subject || "").trim(), message = String(body.body || "").trim();
      if (!subject || subject.length > 160 || !message || message.length > 8000) return bad("Enter a subject and message within the allowed length.");
      const draft = { subject, body: message, updatedAt: new Date().toISOString() }; await env.DATA.put("campaign:draft", JSON.stringify(draft));
      return json({ ok: true, draft });
    }
    if (p === "/api/admin/newsletter/send" && m === "POST") {
      if (!env.BREVO_API_KEY) return bad("BREVO_API_KEY is not configured on the Worker yet.", 503);
      const body = await readJSON(req).catch(() => ({})); const subject = String(body.subject || "").trim(), message = String(body.body || "").trim();
      if (!subject || subject.length > 160 || !message || message.length > 8000) return bad("Enter a subject and message within the allowed length.");
      const subscribers = (await grab("sub:", 1000)).filter(x => RULES.email(x.email)); if (!subscribers.length) return bad("There are no newsletter subscribers yet.", 409);
      const createdAt = new Date().toISOString(), id = crypto.randomUUID(), key = `campaign:${createdAt}:${id}`;
      const campaign = { id, _key: key, subject, body: message, createdAt, status: "Queued", recipients: subscribers.length, sent: 0, failed: 0 };
      await env.DATA.put(key, JSON.stringify(campaign)); await env.DATA.delete("campaign:draft");
      ctx.waitUntil(sendNewsletterCampaign(env, campaign, subscribers));
      return json({ ok: true, queued: true, recipients: subscribers.length, id });
    }
    const sm = p.match(/^\/api\/admin\/stock\/(.+)$/);
    if (sm && m === "PATCH") {
      const productId = decodeURIComponent(sm[1]); const d = await readJSON(req);
      const store = await getStore(env); if (!store || !Array.isArray(store.products)) return bad("Store data is not published yet.", 409);
      const pr = store.products.find((x) => String(x.id) === productId); if (!pr) return bad("Product not found.", 404);
      const next = Math.max(0, Math.floor(Number(d.stock))); if (!Number.isFinite(next)) return bad("Enter a valid stock quantity.");
      const before = Number(pr.stock || 0); pr.stock = next;
      const ver = await saveStore(env, store, url.origin);
      await logInventory(env, { productId: pr.id, productName: pr.name, before, after: next, reason: String(d.reason || "Manual stock adjustment"), ref: String(d.ref || ""), actor: "admin" });
      return json({ ok: true, product: { id: pr.id, stock: next }, updatedAt: ver });
    }
    const rm = p.match(/^\/api\/admin\/return\/(.+)$/);
    if (rm && m === "PATCH") {
      const key = decodeURIComponent(rm[1]); if (!key.startsWith("return:")) return bad("Unknown return request.");
      const rr = await env.DATA.get(key, "json"); if (!rr) return bad("Return request not found.", 404);
      const d = await readJSON(req); const allowed = ["Requested", "Under review", "Approved", "Replacement approved", "Refund approved", "Rejected", "Closed"];
      if (d.status && !allowed.includes(d.status)) return bad("Unknown return status.");
      const prev = rr.status; if (d.status) rr.status = d.status;
      if (typeof d.adminNote === "string") rr.adminNote = d.adminNote.slice(0, 800);
      if (typeof d.resolution === "string") rr.resolution = d.resolution.slice(0, 200);
      rr.updatedAt = new Date().toISOString(); rr.events = Array.isArray(rr.events) ? rr.events : [];
      if (rr.status !== prev) rr.events.push({ status: rr.status, at: rr.updatedAt, note: rr.adminNote || "Admin updated request" });
      const found = await findOrder(env, rr.orderId); const order = found && found.order;
      if (rr.status === "Replacement approved" && !rr.replacementStockCommitted) {
        const store = await getStore(env); if (!store || !Array.isArray(store.products)) return bad("Store inventory is unavailable.", 409);
        for (const it of rr.items || []) { const pr = store.products.find((x) => x.id === it.id); if (!pr || Number(pr.stock || 0) < Number(it.qty || 0)) return bad(`Not enough stock for replacement: ${it.name}`); }
        const logs=[];
        for (const it of rr.items || []) { const pr = store.products.find((x) => x.id === it.id); const before=Number(pr.stock||0), after=before-Number(it.qty||0); pr.stock=after; logs.push({productId:pr.id,productName:pr.name,before,after,reason:"Replacement approved",ref:rr.id,actor:"admin"}); }
        await saveStore(env, store, url.origin); await Promise.all(logs.map((x)=>logInventory(env,x))); rr.replacementStockCommitted=true;
      }
      if (order && found) {
        order.returnStatus = rr.status;
        if (rr.status === "Refund approved") { order.refundStatus = "Approved"; order.refundAmount = Number(rr.amount || 0); }
        await env.DATA.put(found.key, JSON.stringify(order));
      }
      await env.DATA.put(key, JSON.stringify(rr));
      if (rr.status !== prev && RULES.email(rr.email)) {
        const msg = rr.status === "Refund approved" ? `Your refund request for order ${rr.orderId} has been approved. Our team will process ${inr(rr.amount)} using the applicable refund method.` :
          rr.status === "Replacement approved" ? `A replacement for your approved items from order ${rr.orderId} has been approved. We will prepare fresh replacement stock.` :
          rr.status === "Rejected" ? `We reviewed your request for order ${rr.orderId}. It could not be approved. ${rr.adminNote || "Please contact support if you need more help."}` :
          `Your return request for order ${rr.orderId} is now: ${rr.status}.`;
        await mailCustomer(env,{to:rr.email,name:rr.name,subject:`Return ${rr.id}: ${rr.status}`,html:shell(`Return request update`, `<p style="font-size:15px;line-height:1.65">${esc(msg)}</p>${rr.adminNote?`<p style="font-size:13px;color:#6B7A72">Note: ${esc(rr.adminNote)}</p>`:""}`, env)});
      }
      return json({ ok: true, item: rr });
    }
    const km = p.match(/^\/api\/admin\/item\/(.+)$/);
    if (km) {
      const key = decodeURIComponent(km[1]);
      if (!/^(order|msg|sub|rev):/.test(key)) return bad("Unknown item.");
      if (m === "DELETE") { await env.DATA.delete(key); return json({ ok: true }); }
      if (m === "PATCH") {
        const cur = await env.DATA.get(key, "json"); if (!cur) return bad("Not found.", 404);
        const d = await readJSON(req);
        if (key.startsWith("order:")) {
          const allowed = ["Processing", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"];
          const prev = cur.status;
          if (d.status && !allowed.includes(d.status)) return bad("Unknown order status.");
          if (typeof d.courier === "string") cur.courier = d.courier.slice(0, 80);
          if (typeof d.awb === "string") cur.awb = d.awb.slice(0, 100);
          if (typeof d.trackingUrl === "string") cur.trackingUrl = /^https?:\/\//i.test(d.trackingUrl) ? d.trackingUrl.slice(0, 500) : "";
          if (typeof d.adminNote === "string") cur.adminNote = d.adminNote.slice(0, 800);
          if (d.status && d.status !== prev) {
            if (d.status === "Cancelled" && ["Shipped","Out for delivery","Delivered"].includes(prev)) return bad("A shipped or delivered order cannot be cancelled here. Use Returns & Refunds instead.");
            if (d.status === "Cancelled" && !cur.stockRestored && Array.isArray(cur.items)) {
              const store = await getStore(env); if (store && Array.isArray(store.products)) {
                const logs=[];
                for (const it of cur.items) { const pr=store.products.find((x)=>x.id===it.id); if(!pr)continue; const before=Number(pr.stock||0),after=before+Number(it.qty||0);pr.stock=after;logs.push({productId:pr.id,productName:pr.name,before,after,reason:"Admin cancellation",ref:cur.id,actor:"admin"}); }
                await saveStore(env,store,url.origin);await Promise.all(logs.map((x)=>logInventory(env,x)));cur.stockRestored=true;
              }
            }
            if (prev === "Cancelled" && d.status !== "Cancelled" && cur.stockRestored && Array.isArray(cur.items)) {
              const store=await getStore(env); if(!store||!Array.isArray(store.products))return bad("Inventory unavailable.",409);
              for(const it of cur.items){const pr=store.products.find((x)=>x.id===it.id);if(!pr||Number(pr.stock||0)<Number(it.qty||0))return bad(`Not enough stock to reopen order ${cur.id}.`);}
              const logs=[];for(const it of cur.items){const pr=store.products.find((x)=>x.id===it.id);const before=Number(pr.stock||0),after=before-Number(it.qty||0);pr.stock=after;logs.push({productId:pr.id,productName:pr.name,before,after,reason:"Order reopened",ref:cur.id,actor:"admin"});}
              await saveStore(env,store,url.origin);await Promise.all(logs.map((x)=>logInventory(env,x)));cur.stockRestored=false;
            }
            cur.status=d.status; const at=new Date().toISOString(); pushOrderEvent(cur,d.status,cur.adminNote||"");
            if (["Packed", "Shipped", "Out for delivery", "Delivered"].includes(d.status) && cur.codConfirmation === "pending") cur.codConfirmation = "confirmed";
            if(d.status==="Packed")cur.packedAt=at;if(d.status==="Shipped")cur.shippedAt=at;if(d.status==="Out for delivery")cur.outForDeliveryAt=at;if(d.status==="Delivered")cur.deliveredAt=at;if(d.status==="Cancelled")cur.cancelledAt=at;
            const messages={Packed:"Your order has been packed by our nursery team and is being prepared for dispatch.",Shipped:"Your Green Ocean order has been shipped.","Out for delivery":"Your order is out for delivery today.",Delivered:"Your order has been marked delivered. We hope your plants arrived healthy and happy.",Cancelled:"Your order has been cancelled and reserved stock has been released."};
            if(messages[d.status]) await mailOrderUpdate(env,cur,`Order ${d.status}`,messages[d.status]);
          }
        }
        if (key.startsWith("msg:") && typeof d.read === "boolean") cur.read = d.read;
        await env.DATA.put(key, JSON.stringify(cur)); return json({ ok: true, item: cur });
      }
    }
  }
  return bad("Not found.", 404);
}


/* ---------- Clean routes, crawlable metadata & structured data ---------- */
const xmlEsc = (v) => String(v == null ? "" : v).replace(/[<>&"']/g, (c) => ({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&apos;"}[c]));
function siteBase(store, url) {
  const d = String(store?.settings?.domain || "").trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(d)) return d;
  if (/(^|\.)greenocean\.co\.in$/i.test(url.hostname)) return "https://www.greenocean.co.in";
  return url.origin;
}
function cleanPathname(p) { p = String(p || "/").replace(/\/{2,}/g, "/"); return p !== "/" ? p.replace(/\/+$/, "") : p; }
function isAppRoute(path) {
  path = cleanPathname(path);
  return path === "/" || /^\/(shop|product(?:\/[^/]+)?|blog(?:\/[^/]+)?|page(?:\/[^/]+)?|cart|wishlist|checkout|thanks(?:\/[^/]+)?|orders|track|account|login|signup|sitemap|csboss(?:\/[^/]+)?|admin(?:\/[^/]+)?)$/.test(path);
}
function pageParts(store, url) {
  const path = cleanPathname(url.pathname), seg = path.split("/").filter(Boolean), base = siteBase(store, url);
  const builtinImages={"img:prod_snake":"/assets/img/prod_snake.jpg?v=1998f728","img:prod_money":"/assets/img/prod_money.jpg?v=30b0e63f","img:prod_peace":"/assets/img/prod_peace.jpg?v=ac88d711","img:prod_aloe":"/assets/img/prod_aloe.jpg?v=1446cc53","img:prod_zz":"/assets/img/prod_zz.jpg?v=7d864a9e","img:hero":"/assets/img/hero.jpg?v=5f203695"};
  let title = store?.settings?.metaTitle || "Green Ocean — Plants, Planters & Gifts";
  let desc = store?.settings?.metaDesc || "Healthy nursery-fresh plants, planters and gifts delivered across India.";
  let robots = "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";
  const schemas = [];
  const abs = (v) => { if (!v) return ""; const raw=builtinImages[String(v)]||String(v); if(/^data:/i.test(raw))return ""; try { return new URL(raw, base).href; } catch { return ""; } };
  const media=store?.settings?.media||{};
  const rawAddr=String(store?.settings?.address||"").trim();
  const pinMatch=rawAddr.match(/\b(\d{6})\b/);
  const biz = {"@context":"https://schema.org","@type":"LocalBusiness","@id":base+"/#business",name:store?.settings?.store||"Green Ocean",url:base+"/",image:media.hero?base+media.hero:base+"/assets/img/hero.jpg",logo:media.logo?base+media.logo:base+"/assets/img/logo.png",telephone:store?.settings?.phone||"",email:store?.settings?.email||"",address:{"@type":"PostalAddress",streetAddress:rawAddr||"Balihari",addressLocality:"Dhanbad",addressRegion:"Jharkhand",postalCode:pinMatch?pinMatch[1]:"828116",addressCountry:"IN"},priceRange:"₹₹"};
  const crumbs = (items) => ({"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:items.map((x,i)=>({"@type":"ListItem",position:i+1,name:x[0],item:base+x[1]}))});
  const privatePage = ["csboss","admin","account","orders","track","cart","checkout","thanks","login","signup","wishlist"].includes(seg[0]||"");
  if (privatePage) robots = "noindex,follow"; else schemas.push(biz);
  if (!seg.length) {
    title = "Green Ocean — Buy Indoor Plants, Planters & Plant Gifts Online";
    schemas.push(crumbs([["Home","/"]]));
  } else if (seg[0] === "product" && seg[1]) {
    const product = (store?.products||[]).find(x=>String(x.id)===seg[1]);
    if (product) {
      const category=(store?.categories||[]).find(c=>c.id===product.cat);
      title = scrubStoreText(product.seoTitle || `${product.name} | Buy Online at Green Ocean`); desc = product.seoDesc || product.desc || product.sub || desc;
      const revs=(store?.reviews||[]).filter(r=>r.status==="Published"&&r.product===product.name&&!DEMO_REVIEW_IDS.has(String(r.id)));
      const ps={"@context":"https://schema.org","@type":"Product","@id":base+path+"#product",name:product.name,description:product.desc||product.sub||"",image:[abs(product.img)||base+"/assets/img/hero.jpg"],sku:String(product.sku||product.id),brand:{"@type":"Brand",name:"Green Ocean"},offers:{"@type":"Offer",url:base+path,priceCurrency:"INR",price:Number(product.price||0).toFixed(2),availability:Number(product.stock||0)>0?"https://schema.org/InStock":"https://schema.org/OutOfStock",itemCondition:"https://schema.org/NewCondition",seller:{"@id":base+"/#business"}}};
      if(revs.length){const avg=revs.reduce((a,r)=>a+Number(r.rating||0),0)/revs.length;ps.aggregateRating={"@type":"AggregateRating",ratingValue:avg.toFixed(1),reviewCount:revs.length};ps.review=revs.slice(0,8).map(r=>({"@type":"Review",author:{"@type":"Person",name:r.name},datePublished:r.date,reviewBody:r.text,reviewRating:{"@type":"Rating",ratingValue:Number(r.rating||0),bestRating:5,worstRating:1},...(r.photo?{image:r.photo}:{})}));}
      schemas.push(ps,crumbs([["Home","/"],["Shop","/shop"],[category?.name||"Category","/shop?cat="+encodeURIComponent(product.cat)],[product.name,path]]));
    }
  } else if (seg[0] === "shop") {
    const catId=url.searchParams.get("cat"),category=(store?.categories||[]).find(c=>c.id===catId),items=(store?.products||[]).filter(p=>p.active!==false&&(!category||p.cat===category.id));
    title=category?(category.seoTitle||`${category.name} | Green Ocean Online Nursery`):"Shop Plants, Planters & Gardening | Green Ocean";desc=category?(category.seoDesc||category.desc||`Shop ${category.name} from Green Ocean.`):"Shop nursery-fresh plants, planters, gardening essentials and plant gifts from Green Ocean.";
    schemas.push({"@context":"https://schema.org","@type":"CollectionPage",name:category?.name||"Plants, Planters & Gardening",url:base+path+(url.search||""),mainEntity:{"@type":"ItemList",itemListElement:items.slice(0,24).map((p,i)=>({"@type":"ListItem",position:i+1,url:base+"/product/"+encodeURIComponent(p.id),name:p.name}))}},crumbs(category?[["Home","/"],["Shop","/shop"],[category.name,"/shop?cat="+encodeURIComponent(category.id)]]:[["Home","/"],["Shop","/shop"]]));
  } else if (seg[0] === "page" && seg[1]) {
    const pg=(store?.pages||[]).find(x=>x.slug===seg[1]); if(pg){title=pg.seoTitle||`${pg.title} | Green Ocean`;desc=pg.seoDesc||String(pg.body||"").replace(/\s+/g," ").slice(0,155)||desc;schemas.push(crumbs([["Home","/"],[pg.title,path]]));
      if(pg.slug==="faq"){const blocks=String(pg.body||"").split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean),qa=blocks.map(block=>{const m=block.match(/^(.+?)\s+[—–-]\s+([\s\S]+)$/);return m?{q:m[1].trim(),a:m[2].trim()}:null;}).filter(Boolean);if(qa.length)schemas.push({"@context":"https://schema.org","@type":"FAQPage",mainEntity:qa.map(x=>({"@type":"Question",name:x.q,acceptedAnswer:{"@type":"Answer",text:x.a}}))});}
    }
  } else if (seg[0] === "blog") {
    const post=seg[1]&&(store?.blogs||[]).find(x=>String(x.id)===seg[1]);title=post?(post.seoTitle||`${post.title} | Green Ocean Plant Care`):"Green Ocean Plant Care — Guides & Tips";desc=post?(post.seoDesc||String(post.excerpt||post.body||"").replace(/\s+/g," ").slice(0,155)):"Practical plant care guides for watering, light, repotting and healthier indoor plants.";schemas.push(crumbs(post?[["Home","/"],["Plant Care","/blog"],[post.title,path]]:[["Home","/"],["Plant Care","/blog"]]));
  }
  let canonical = base + path;
  if (seg[0] === "shop") { const c=url.searchParams.get("cat"); if(c) canonical += "?cat="+encodeURIComponent(c); }
  return { title: scrubStoreText(title), desc: scrubStoreText(desc), robots, canonical, schemas };
}
function replaceTag(html, re, replacement) { return re.test(html) ? html.replace(re, replacement) : html.replace("</head>", replacement+"\n</head>"); }
function injectSEO(html, parts) {
  html = replaceTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${esc(parts.title)}</title>`);
  html = replaceTag(html, /<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${esc(parts.desc)}">`);
  html = replaceTag(html, /<meta\s+name=["']robots["'][^>]*>/i, `<meta name="robots" content="${esc(parts.robots)}">`);
  html = replaceTag(html, /<link\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${esc(parts.canonical)}">`);
  html = replaceTag(html, /<meta\s+property=["']og:title["'][^>]*>/i, `<meta property="og:title" content="${esc(parts.title)}">`);
  html = replaceTag(html, /<meta\s+property=["']og:description["'][^>]*>/i, `<meta property="og:description" content="${esc(parts.desc)}">`);
  html = replaceTag(html, /<meta\s+property=["']og:url["'][^>]*>/i, `<meta property="og:url" content="${esc(parts.canonical)}">`);
  const jsonld=(parts.schemas||[]).filter(Boolean).map((x,i)=>`<script type="application/ld+json" data-ssr-schema="${i}">${JSON.stringify(x).replace(/</g,"\\u003c")}</script>`).join("\n");
  if(jsonld)html=html.replace("</head>",jsonld+"\n</head>");
  return html;
}
async function serveApp(req, env, url) {
  const store=(await getStore(env))||{};
  const indexURL=new URL("/index.html",url.origin);
  const ar=await env.ASSETS.fetch(new Request(indexURL,{method:"GET",headers:req.headers}));
  if(!ar.ok)return ar;
  const html=injectSEO(await ar.text(),pageParts(store,url));
  const h=new Headers(ar.headers);h.set("content-type","text/html; charset=UTF-8");h.set("cache-control","no-cache");
  return new Response(html,{status:200,headers:h});
}
async function serveSitemap(env,url){
  const store=(await getStore(env))||{},base=siteBase(store,url),paths=["/","/shop","/blog","/page/story","/page/contact","/page/faq","/page/shipping","/page/returns","/page/privacy","/page/terms"];
  for(const c of (store.categories||[]).filter(x=>x.active!==false))paths.push("/shop?cat="+encodeURIComponent(c.id));
  for(const p of (store.products||[]).filter(x=>x.active!==false))paths.push("/product/"+encodeURIComponent(p.id));
  for(const b of (store.blogs||[]).filter(x=>x.active!==false))paths.push("/blog/"+encodeURIComponent(b.id));
  const xml=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(paths)].map(p=>`  <url><loc>${xmlEsc(base+p)}</loc></url>`).join("\n")}\n</urlset>`;
  return new Response(xml,{headers:{"content-type":"application/xml; charset=UTF-8","cache-control":"public, max-age=3600"}});
}
async function serveInvoice(req,env,url,orderId){
  if(await limited(env,req,"invoice",20,600))return bad("Too many invoice requests. Please try again in a few minutes.",429);
  const store=(await getStore(env))||{}, s=store.settings||{};
  const email=String(url.searchParams.get("email")||"").trim().toLowerCase();
  const phone=String(url.searchParams.get("phone")||"").replace(/[^0-9]/g,"").slice(-4);
  if(!RULES.email(email)||phone.length!==4)return bad("Open the invoice link from your order email or your Orders page.",400);
  const found=await findOrder(env,orderId); if(!found)return bad("Order not found.",404);
  const o=found.order;
  if(String(o.email||"").toLowerCase()!==email||String(o.phone||"").replace(/[^0-9]/g,"").slice(-4)!==phone)return bad("That email and mobile number do not match this order.",403);
  const itemRows=(o.items||[]).map(i=>`<tr><td>${esc(i.name)}</td><td style="text-align:center">${i.qty}</td><td style="text-align:right">${inr(i.price)}</td><td style="text-align:right">${inr(i.price*i.qty)}</td></tr>`).join("");
  const html=`<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(o.id)}</title>
<style>
@page{size:A4;margin:0}
body{font-family:Arial,Helvetica,sans-serif;color:#1a2e22;margin:0;padding:14px;font-size:12px}
.sheet{width:99mm;max-width:100%;margin:0 auto}
h1{font-size:15px;margin:0 0 2px}
.muted{color:#6B7A72;font-size:10.5px}
.row{display:flex;justify-content:space-between;gap:10px;margin:10px 0;flex-wrap:wrap;font-size:11px}
table{width:100%;border-collapse:collapse;margin-top:8px}
th,td{padding:4px 3px;border-bottom:1px solid #E2E7E3;font-size:10.5px;text-align:left}
th{color:#6B7A72;font-weight:600;font-size:9px;text-transform:uppercase}
.totals{width:100%;margin-top:6px}
.totals div{display:flex;justify-content:space-between;padding:2px 0;font-size:11px}
.totals .grand{font-weight:700;font-size:13px;border-top:2px solid #1a2e22;margin-top:4px;padding-top:5px}
.print-btn{margin:0 0 14px;padding:9px 18px;border-radius:999px;border:0;background:#14532d;color:#fff;font-size:13px;cursor:pointer}
.foot{font-size:9px;margin-top:14px}
@media print{.print-btn{display:none}body{padding:0}.sheet{width:105mm;height:148.5mm;padding:8mm;box-sizing:border-box;page-break-after:always}}
</style></head><body><div class="sheet">
<button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
<h1>${esc(s.store||"Green Ocean")}</h1>
<div class="muted">${esc(s.address||"")}${s.gst?` · GSTIN: ${esc(s.gst)}`:""}</div>
<div class="muted">${esc(s.email||"")} · ${esc(s.phone||"")}</div>
<div class="row">
  <div><b>Tax Invoice</b><br><span class="muted">Order: ${esc(o.id)}</span><br><span class="muted">Date: ${esc(o.date||"")}</span></div>
  <div><b>Billed to</b><br>${esc(o.name)}<br>${esc(o.address)}<br>${esc(o.phone)} · ${esc(o.email)}</div>
</div>
<table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Amount</th></tr></thead>
<tbody>${itemRows}</tbody></table>
<div class="totals">
  <div><span>Subtotal</span><span>${inr(o.subtotal)}</span></div>
  ${o.discount?`<div><span>Discount${o.coupon?` (${esc(o.coupon)})`:""}</span><span>-${inr(o.discount)}</span></div>`:""}
  <div><span>Shipping</span><span>${o.delivery?inr(o.delivery):"Free"}</span></div>
  <div class="grand"><span>Total</span><span>${inr(o.total)}</span></div>
</div>
<p class="foot muted">Payment: ${esc(o.pay)}${o.payment&&o.payment.ref?` · Ref: ${esc(o.payment.ref)}`:""}. Prices are inclusive of applicable taxes.</p>
</div></body></html>`;
  return new Response(html,{headers:{"content-type":"text/html; charset=UTF-8","cache-control":"no-cache"}});
}
async function serveRobots(env,url){const store=(await getStore(env))||{},base=siteBase(store,url);return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /csboss\nDisallow: /track\nDisallow: /checkout\nDisallow: /account\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`,{headers:{"content-type":"text/plain; charset=UTF-8","cache-control":"public, max-age=3600"}});}

/* Unconfirmed COD orders (no captcha configured) older than 72 hours are
   auto-cancelled and their stock released, so fake orders cannot lock stock.
   Needs the cron trigger in wrangler.jsonc. */
async function expirePendingCod(env) {
  const cutoff = Date.now() - 72 * 3600 * 1000;
  let cursor;
  do {
    const l = await env.DATA.list({ prefix: "order:", limit: 1000, ...(cursor ? { cursor } : {}) });
    for (const k of l.keys) {
      const order = await env.DATA.get(k.name, "json");
      if (!order || order.codConfirmation !== "pending" || order.status !== "Processing") continue;
      if (new Date(order.createdAt || 0).getTime() > cutoff) continue;
      const store = await getStore(env);
      if (store && Array.isArray(store.products) && !order.stockRestored) {
        const logs = [];
        for (const it of order.items || []) {
          const pr = store.products.find((x) => x.id === it.id); if (!pr) continue;
          const before = Number(pr.stock || 0), after = before + Number(it.qty || 0); pr.stock = after;
          logs.push({ productId: pr.id, productName: pr.name, before, after, reason: "Unconfirmed COD auto-cancel", ref: order.id, actor: "system" });
        }
        await saveStore(env, store);
        await Promise.all(logs.map((x) => logInventory(env, x)));
        order.stockRestored = true;
      }
      order.status = "Cancelled"; order.cancelledAt = new Date().toISOString();
      pushOrderEvent(order, "Cancelled", "COD not confirmed within 72 hours");
      await env.DATA.put(k.name, JSON.stringify(order));
      await mailOrderUpdate(env, order, "Order cancelled", "Your Cash on Delivery order was cancelled because we could not confirm it. Please order again or contact us if this was a mistake.");
    }
    if (l.list_complete) break;
    cursor = l.cursor;
  } while (cursor);
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(expirePendingCod(env).catch(() => {}));
  },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    let resp;
    if (url.pathname.startsWith("/api/")) {
      try { resp = await api(req, env, url, ctx); }
      catch (e) { resp = bad("Something went wrong on our side. Please try again.", 500); }
      return withSecurity(resp);
    }
    if (req.method === "GET" && /^\/media\/[A-Za-z0-9-]+$/.test(url.pathname)) return withSecurity(await serveManagedMedia(env, url.pathname.split("/").pop()));
    if (req.method === "GET" && /^\/invoice\/[A-Za-z0-9-]+$/.test(url.pathname)) return withSecurity(await serveInvoice(req, env, url, url.pathname.split("/").pop()));
    if (req.method === "GET" && cleanPathname(url.pathname) === "/sitemap.xml") return withSecurity(await serveSitemap(env, url));
    if (req.method === "GET" && cleanPathname(url.pathname) === "/robots.txt") return withSecurity(await serveRobots(env, url));
    if (req.method === "GET" && url.pathname === "/favicon.ico") return withSecurity(Response.redirect(url.origin + "/assets/img/favicon.png", 301));
    if (req.method === "GET" && isAppRoute(url.pathname)) {
      try { return withSecurity(await serveApp(req, env, url)); }
      catch (e) { return withSecurity(bad("The website could not be loaded right now.", 500)); }
    }
    const asset = await env.ASSETS.fetch(req);
    if (asset.ok && /\/assets\//.test(url.pathname)) {
      const h = new Headers(asset.headers); h.set("cache-control", url.searchParams.has("v") ? "public, max-age=31536000, immutable" : "public, max-age=86400");
      return withSecurity(new Response(asset.body, { status: asset.status, headers: h }));
    }
    return withSecurity(asset);
  },
};
