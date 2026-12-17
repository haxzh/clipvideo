# Cutline

Cutline is a privacy-first, browser-based video splitter. Videos are processed locally with FFmpeg WebAssembly and are never uploaded by the splitter.

## Run locally

Requirements: Node.js 20.19+, Firebase Authentication/Firestore on the Spark plan, and a recent Chrome or Edge browser.

```powershell
npm install
copy .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Setup

1. Create a Firebase project on the Spark plan and enable Authentication email/password and Google providers.
2. Create a Firestore database and set the Firebase Admin service-account variables.
2. Set the Razorpay key, secret, webhook secret, and test/live mode.
3. Set `RESEND_API_KEY` and `EMAIL_FROM` for transactional email.
4. Seed plans and set the first admin custom claim:

```powershell
$env:FIREBASE_PROJECT_ID="your-project"
$env:FIREBASE_CLIENT_EMAIL="firebase-adminsdk@..."
$env:FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----..."
$env:ADMIN_EMAIL="admin@example.com"
$env:ADMIN_PASSWORD="a-strong-password"
npm run seed
```

## Razorpay

- Create a Razorpay account and choose test or live mode.
- Add the webhook URL `https://your-domain/api/webhooks/razorpay`.
- Subscribe to `payment.captured`, `payment.failed`, `subscription.activated`, `subscription.charged`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, and `refund.processed`.
- Copy the webhook secret into `RAZORPAY_WEBHOOK_SECRET`.
- Create or update a Plan in Firestore; changing the immutable Razorpay price requires creating a new Razorpay Plan ID.

## Google OAuth

In Firebase Authentication, enable the Google provider and add the local and Vercel domains to Authorized domains.

## Vercel

Set all required environment variables in Vercel. The repository includes `next.config.mjs` and `vercel.json` COOP/COEP headers for cross-origin isolation.

The browser uses `showDirectoryPicker` where supported and downloads clips individually as a fallback.

## Tests

```powershell
npm test
npm run build
```
