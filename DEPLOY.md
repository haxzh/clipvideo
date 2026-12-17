# Cutline Production Deployment Guide (Vercel)

## 1. Vercel Environment Variables
Add the following variables in **Vercel Dashboard → Project → Settings → Environment Variables** (Production & Preview):

| Variable | Scope | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public | Production URL, e.g. `https://cutline.app` (no trailing slash) |
| `FIREBASE_PROJECT_ID` | Server | Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | Server | Service account `client_email` |
| `FIREBASE_PRIVATE_KEY` | Server | Service account `private_key` (preserve `\n` escapes) |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Public | Firebase Web SDK API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Public | `<project>.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Public | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Public | Firebase Web App ID |
| `RAZORPAY_MODE` | Server | Set to `live` in production |
| `RAZORPAY_KEY_ID` | Server | `rzp_live_...` |
| `RAZORPAY_KEY_SECRET` | Server | Razorpay live key secret (never expose to client) |
| `RAZORPAY_WEBHOOK_SECRET` | Server | Webhook signing secret from Razorpay Dashboard |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public | Same as `RAZORPAY_KEY_ID` (`rzp_live_...`) |
| `RESEND_API_KEY` | Server | Resend API key |
| `EMAIL_FROM` | Server | Verified sender, e.g. `Cutline <noreply@cutline.app>` |
| `NEXT_PUBLIC_SENTRY_DSN` | Public | Sentry DSN (client) |
| `SENTRY_DSN` | Server | Sentry DSN (server/edge) |
| `SENTRY_AUTH_TOKEN` | Build | Optional for source-map upload |
| `SENTRY_ORG` / `SENTRY_PROJECT` | Build | Optional for source-map upload |

## 2. Firebase Configuration
1. **Authorized Domains**: In **Firebase Console → Authentication → Settings → Authorized domains**, add your production domain (e.g. `cutline.app`, `www.cutline.app`, `clipvideo.vercel.app`) so Google Sign-In popups succeed.
2. **Firestore Rules & Indexes**:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
3. **Seed Initial Admin & Plans** (run once with production credentials in `.env.local`):
   ```bash
   ADMIN_EMAIL=you@yourdomain.com ADMIN_PASSWORD=StrongPassword! npm run seed
   ```

## 3. Razorpay Live Mode & Webhook
1. Switch Razorpay Dashboard to **Live Mode** and generate `rzp_live_*` API keys.
2. Go to **Settings → Webhooks → Add New Webhook**:
   - **URL**: `https://<your-domain>/api/webhooks/razorpay`
   - **Secret**: Copy into `RAZORPAY_WEBHOOK_SECRET`
   - **Events**: `payment.captured`, `payment.failed`, `subscription.activated`, `subscription.charged`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `refund.processed`
3. Note: Plans are created automatically in Razorpay when an admin saves a plan in `/admin` or on first checkout.

## 4. DNS & Custom Domain (Vercel)
1. In **Vercel → Project → Settings → Domains**, add `cutline.app` and `www.cutline.app`.
2. Configure DNS at your registrar:
   - Apex (`@`): `A` record → `76.76.21.21`
   - Subdomain (`www`): `CNAME` → `cname.vercel-dns.com`
3. Set `NEXT_PUBLIC_SITE_URL=https://cutline.app` and redeploy so `sitemap.xml`, `robots.txt`, `opengraph-image`, and Resend email links point to your custom domain.

## 5. Security & Isolation Headers Verification
`next.config.mjs` and `vercel.json` apply:
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: credentialless` (enables `SharedArrayBuffer` for multi-thread FFmpeg while allowing Razorpay Checkout & Google Auth)
- `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy`
- Immutable 1-year caching on `/ffmpeg/*`

## 6. Post-Deploy Test Checklist
- [ ] Visit `https://<your-domain>/api/health` → returns `{ "status": "ok", "videoUpload": false }`.
- [ ] Verify `https://<your-domain>/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, and `/opengraph-image`.
- [ ] Drop a video on `/` as a guest → verify `window.crossOriginIsolated === true` in DevTools and clips save to folder / ZIP with zero network upload.
- [ ] Sign up via Email/Password and Google Sign-In → verify `__session` cookie is `HttpOnly` + `Secure` and `/dashboard` loads.
- [ ] Complete a Razorpay checkout on `/billing` → verify webhook updates `subscriptions/{uid}` and `payments/{id}` in Firestore and sends Resend confirmation email.
- [ ] Log in as admin → open `/admin`, edit a plan price, confirm before/after modal → verify `/pricing` reflects the new price within seconds.
- [ ] Trigger a test error or check `/nonexistent-route` → confirm custom 404/error page renders and Sentry receives events.
