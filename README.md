# 🚀 Seedance v2.0 Generator — High-Octane AI Video Workspace

> **A beautifully designed, fully-integrated AI video playground.** Built with Next.js, this open-source template serves as a complete, self-contained SaaS boilerplate for generating, editing, and managing high-quality AI videos fueled by the Seedance v2.0 engine.

## 🌐 Live Manifestation

[**Experience the Seedance engine live here**](https://seedance-2-generator.vercel.app/)

Sign in with Google to explore the Generation Studio, Edit Mode, and Credit Tiers directly from your browser. Our glassmorphic, high-fidelity interface is fully responsive and production-ready.

---

Seedance v2.0 Generator is not just another wrapper — it's a production-ready, highly-optimized AI web application. Out of the box, it seamlessly manages User Authentication, Credits & Billing, Image Persistence, and asynchronous AI video generation polling using a sleek Next.js (App Router) architecture. It empowers you to build professional-grade AI workflows with built-in mobile optimization, making it the perfect starting point for your next AI SaaS.

**Why use Seedance v2.0 Generator?**

- **Production-Ready SaaS** — Complete with Google OAuth and Stripe Checkout workflows built-in.
- **Advanced Video Studio** — Seamlessly toggle between prompt-based Text-to-Video generation and Multi-Image Reference editing.
- **Historical Archive** — All creations are securely persisted to a PostgreSQL database for a customized user gallery.
- **Minimalist UX** — Custom dropdowns, high-fidelity micro-animations, and complete mobile-stacked responsiveness.
- **Extensible API** — Easily swap out the underlying AI engine without breaking the application UI.

## ✨ Core Features

- **Kinetic Video Studio** — Generate stunning visuals with text prompts. Includes options for advanced `Aspect Ratio` tuning, tiered resolutions from 480p through 4k, and model-aware credit costs.
- **Multi-Image Reference Mode** — Transition smoothly to editing. Upload local images or add up to 9 external image URLs to use as visual reference nodes.
- **My Creations Archive** — A dedicated history vault for logged-in users. Displays past generations securely fetched from the database, viewable in a detailed inspector modal with 1-click downloads.
- **Credit Tiers & Billing** — Complete Stripe integration. Start users off with a seed balance, map generations to credit deductions, and seamlessly route them to an interactive pricing page.
- **Minimal & Dynamic UI** — Built on Tailwind CSS and Framer Motion, ensuring every state transition, loading spinner, and dropdown elegantly guides the user.

---

## ⚡ Deployment: Vercel & Production

Deploying an instance of Seedance v2.0 Generator to the web requires minimal configuration. The architecture is engineered explicitly for **Vercel** serverless environments.

### 🔑 Required Environment Variables

To successfully deploy and run, you must populate the following environment variables in your Vercel project settings:

| Service               | Variable                             | Description & Source                                                                                                                                                                                   |
| :-------------------- | :----------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Database**          | `DATABASE_URL`                       | PostgreSQL connection string ([Supabase](https://supabase.com) or [Neon](https://neon.tech))                                                                                                           |
|                       | `DIRECT_URL`                         | Direct DB connection for Prisma migrations                                                                                                                                                             |
| **NextAuth / Google** | `NEXTAUTH_SECRET`                    | Secure random string generated via `openssl rand -base64 32`                                                                                                                                           |
|                       | `NEXTAUTH_URL`                       | App origin used by NextAuth redirects. Use `http://localhost:3000` locally, or your production domain (e.g. `https://my-app.vercel.app`) in production.                                                |
|                       | `GOOGLE_CLIENT_ID`                   | Get from [Google Cloud Console](https://console.cloud.google.com/apis/credentials). For local OAuth, add `http://localhost:3000/api/auth/callback/google` to Authorized redirect URIs.                 |
|                       | `GOOGLE_CLIENT_SECRET`               | Get from [Google Cloud Console](https://console.cloud.google.com/apis/credentials). If your local dev server uses another port, update the Google redirect URI origin to match that port.              |
| **Stripe Billing**    | `STRIPE_SECRET_KEY`                  | Get from [Stripe Dashboard](https://dashboard.stripe.com/apikeys)                                                                                                                                      |
|                       | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Get from [Stripe Dashboard](https://dashboard.stripe.com/apikeys)                                                                                                                                      |
|                       | `STRIPE_WEBHOOK_SECRET`              | Webhook secret for resolving credit purchases. Configure Stripe to send webhooks to `http://localhost:3000/api/stripe/webhook` locally, or `https://your-domain.com/api/stripe/webhook` in production. |
| **AI Generator**      | `ARK_API_KEY`                        | Create an account and get key from [https://console.volcengine.com/home](https://console.volcengine.com/home)                                                                                          |
|                       | `SEEDANCE_PRICING_MODE`              | Selects the Seedance provider price table. Use `RMB` or `USD`; defaults to `RMB`.                                                                                                                      |
|                       | `CREDIT_PROFIT_FACTOR`               | Credit charge multiplier applied to estimates and final Seedance usage. Defaults to `1.2`.                                                                                                             |

For payment lifecycle tracking, configure the Stripe webhook endpoint to receive `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, and `payment_intent.payment_failed`.

---

## 🛠️ Local Development

Ready to iterate locally? Setup is straightforward.

### Prerequisites

- [Node.js](https://nodejs.org/en/) (v18 or higher)
- A local PostgreSQL instance or a free cloud Database URL.

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/dingjianrui-crypto/seedancex
cd seedance-v2-generator

# 2. Install dependencies
npm install

# 3. Setup Environment
cp .env.example .env
# Open .env and insert your specific keys.

# 4. Initialize Database Schema
npx prisma generate
npx prisma db push

# 5. Start the Development Server
npm run dev
```

The graphical console should now be heavily responsive on `http://localhost:3000`.

---

_Seedance v2.0 Generator: A modular, mobile-ready, production-grade AI video workspace built for creators and builders._
