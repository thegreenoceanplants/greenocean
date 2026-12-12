# Green Ocean — greenocean.co.in

Website + admin panel + a small server, all running on Cloudflare Workers (free plan).
Payments are live: **Razorpay** and **Cashfree** (UPI / cards / netbanking) plus
**Cash on Delivery**, each switchable from Admin → Website Settings.

```
public/            the website (index.html, sitemap, photos…)
src/worker.js      the server: saves admin changes, orders, messages, reviews, subscribers
wrangler.jsonc     Cloudflare settings
```

## One-time setup (Cloudflare dashboard)
1. **Storage** → Storage & databases → **KV** → Create → name `greenocean-data` → copy its **ID**
2. In GitHub open `wrangler.jsonc` → pencil ✏️ → replace the KV `id` with that ID → Commit
3. Workers & Pages → **greenocean** → Settings → **Variables and Secrets** → Add the
   secrets listed under "After every deploy" below (type **Secret** — never write
   secret values into this repo) → Deploy
4. Email Routing → Destination addresses → `thegreenoceanplants@gmail.com` must show **Verified**
5. Open `https://greenocean.co.in/#/csboss`, sign in with username `csboss` + the
   `ADMIN_PASSWORD` secret. The first sign-in publishes the website data. After
   that every change goes live by itself.

## After every deploy — check these
1. **Secrets still set** (Workers & Pages → greenocean → Settings → Variables and
   Secrets). Required: `ADMIN_PASSWORD` (long random password, 16+ characters).
   For online payments: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
   `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`. Optional but recommended:
   `RAZORPAY_WEBHOOK_SECRET`, `CASHFREE_WEBHOOK_SECRET` (order recovery if a
   customer's browser closes after paying), `TURNSTILE_SECRET_KEY` (COD captcha),
   `BREVO_API_KEY` (thank-you emails), `SUPABASE_SERVICE_ROLE_KEY` (admin
   customer block/unblock/delete, and guest-order auto-account: a guest order
   creates a Supabase account for the customer's email and emails them a
   random password — needs `BREVO_API_KEY` too; without either secret the
   step is skipped and guest orders work exactly as before).
2. **Health check:** `https://greenocean.co.in/api/health` should show `"ok":true`.
3. **Admin sign-in:** open `https://greenocean.co.in/#/csboss`, username `csboss`.
   In Admin → Offers & Coupons, check the coupon list — delete or rename any
   coupon you did not create yourself (an old demo coupon code was once visible
   in the website files, so treat that code as public and never reuse it).
4. **Test order:** place one small real order end-to-end (COD, and one online
   payment if you changed payment settings), confirm it appears in
   Admin → Orders, the stock went down, and the order email arrived. Cancel /
   refund the test order afterwards.
5. **Pincode block check:** if you use Admin → Website Settings → blocked
   pincodes, confirm checkout refuses a blocked pincode and accepts a normal one.

## Optional: thank-you emails to customers
Create a Brevo account, verify `support@greenocean.co.in` as a sender, make an API key,
and add it as another **Secret** named `BREVO_API_KEY`. Customers then get a thank-you
email for every order and message. Without it, only you get emails.

## Limits of the free plan
KV allows about 1,000 saves a day — plenty for a nursery shop.
