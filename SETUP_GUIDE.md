# Cutline SaaS Setup & Deployment Guide

## 1. Firebase Project (Spark Free Plan)
1. Create a project in [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** → Sign-in providers: **Email/Password** and **Google**.
3. Create **Cloud Firestore** database (Native mode).
4. Deploy `firestore.rules` and `firestore.indexes.json`:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
5. Generate a Service Account key (**Project Settings → Service Accounts → Generate new private key**) and copy `project_id`, `client_email`, and `private_key` into `.env.local` / Vercel Environment Variables.
6. Copy your Web App SDK config (`apiKey`, `authDomain`, `projectId`, `appId`) into `NEXT_PUBLIC_FIREBASE_*`.

## 2. Razorpay Setup (Test & Live)
1. In Razorpay Dashboard → **Settings → API Keys**, generate your `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
2. Add `NEXT_PUBLIC_RAZORPAY_KEY_ID` (same as `RAZORPAY_KEY_ID`).
3. Create a Webhook in Razorpay (**Settings → Webhooks**) pointing to:
   `https://<your-domain>/api/webhooks/razorpay`
4. Select events:
   - `payment.captured`
   - `payment.failed`
   - `subscription.activated`
   - `subscription.charged`
   - `subscription.halted`
   - `subscription.cancelled`
   - `subscription.completed`
   - `refund.processed`
5. Set `RAZORPAY_WEBHOOK_SECRET` in your environment variables.
6. Note: Razorpay Plans are created automatically on first checkout or when an admin edits a plan price in `/admin`.

## 3. Resend Email Setup
1. Create an API key in [Resend](https://resend.com/) and set `RESEND_API_KEY`.
2. Verify your sending domain and set `EMAIL_FROM=Cutline <noreply@yourdomain.com>`.

## 4. Seed Admin User & Default Plans
Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env.local`, then run:
```bash
npm run seed
```
This creates the admin user, assigns the `role: "admin"` custom claim, and seeds `free`, `pro`, and `studio` plans + `siteSettings/global`.

## 5. Deploy to Vercel
1. Push to GitHub and import into Vercel.
2. Add all variables from `.env.example` in Vercel Project Settings.
3. `vercel.json` and `next.config.mjs` automatically configure:
   - `Cross-Origin-Opener-Policy: same-origin`
   - `Cross-Origin-Embedder-Policy: credentialless` (supports `SharedArrayBuffer` AND Razorpay Checkout / Google Sign-In)
   - Immutable caching for `/ffmpeg/*` assets.

## 6. Verification Checklist
- [ ] Drop a video on `/` without logging in → splits locally in browser, saves to folder (Chrome/Edge) or downloads ZIP (Safari/Firefox/mobile).
- [ ] Sign up at `/signup` → session cookie set, redirected to `/dashboard`.
- [ ] Upgrade to Pro at `/billing` in Razorpay test mode → webhook activates `pro` plan in Firestore.
- [ ] Edit Pro price in `/admin` → before/after modal confirms, new Razorpay Plan ID created, `/pricing` updates immediately.
- [ ] Cancel subscription in `/billing` and test refund in `/admin`.
- [ ] Run `npm test` and `npm run build` cleanly.
