OneTouch Detailing - Ready-to-deploy Node.js project
----------------------------------------------------

Contents:
- public/ (static front-end)
- server.js (Express backend: handles bookings, sends email, creates Stripe Checkout sessions)
- package.json
- .env.example

Quick start (locally)
1. Copy .env.example -> .env and fill values (Stripe keys, SMTP credentials).
2. Install dependencies:
   npm install
3. Run:
   npm start
4. Open http://localhost:3000

Deploy (Render.com)
1. Push this repo to GitHub.
2. Create a new Web Service on Render and point to the repo.
3. Build command: npm install
   Start command: node server.js
4. Add the environment variables (from .env) in the Render dashboard.
5. Add a Stripe webhook endpoint for:
   https://YOUR_DOMAIN/webhook
   event: checkout.session.completed
   and paste the webhook signing secret into STRIPE_WEBHOOK_SECRET.

Notes
- For Gmail SMTP: generate an App Password (Google Account -> Security -> App passwords) and use it as SMTP_PASS.
- The booking system is intentionally simple and stores no DB; for production, integrate a database (MongoDB, Postgres) to persist bookings.
- Replace the placeholder BASE_URL with your actual domain when you deploy.
