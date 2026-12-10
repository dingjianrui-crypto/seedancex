# 🚀 Seedance Generator — High-Octane AI Video Workspace

> **A beautifully designed, fully-integrated AI video playground.** Built with Next.js, this open-source template generates, edits, and manages high-quality AI videos with Seedance 2.5 and Seedance 2.0.

## 🌐 Live Manifestation

[**Experience the Seedance engine live here**](https://seedance-2-generator.vercel.app/)

Sign in with Google to explore the Generation Studio, Edit Mode, and Credit Tiers directly from your browser. Our glassmorphic, high-fidelity interface is fully responsive and production-ready.

---

Seedance Generator is not just another wrapper — it's a production-ready, highly-optimized AI web application. Out of the box, it seamlessly manages User Authentication, Credits & Billing, Image Persistence, and asynchronous AI video generation polling using a sleek Next.js (App Router) architecture. It empowers you to build professional-grade AI workflows with built-in mobile optimization, making it the perfect starting point for your next AI SaaS.

**Why use Seedance Generator?**

- **Production-Ready SaaS** — Complete with Google OAuth and Stripe Checkout workflows built-in.
- **Advanced Video Studio** — Seamlessly toggle between prompt-based Text-to-Video generation and Multi-Image Reference editing.
- **Historical Archive** — All creations are securely persisted to a PostgreSQL database for a customized user gallery.
- **Minimalist UX** — Custom dropdowns, high-fidelity micro-animations, and complete mobile-stacked responsiveness.
- **Extensible API** — Easily swap out the underlying AI engine without breaking the application UI.

## ✨ Core Features

- **Kinetic Video Studio** — Generate stunning visuals with text prompts. Includes options for advanced `Aspect Ratio` tuning, tiered resolutions from 480p through 4k, and model-aware credit costs.
- **Multimodal Reference Mode** — Seedance 2.5 supports up to 30 images, 10 videos, and 10 audio references, including audio-only generation and output durations up to 30 seconds.
- **Database-Backed Pricing Administration** — The protected `/admin` console controls RMB/USD prices, the USD-to-RMB rate, and per-model profit and discount percentages without redeployment.
- **My Creations Archive** — A dedicated history vault for logged-in users. Displays past generations securely fetched from the database, viewable in a detailed inspector modal with 1-click downloads.
- **Credit Tiers & Billing** — Complete Stripe integration. Start users off with a seed balance, map generations to credit deductions, and seamlessly route them to an interactive pricing page.
- **Minimal & Dynamic UI** — Built on Tailwind CSS and Framer Motion, ensuring every state transition, loading spinner, and dropdown elegantly guides the user.

---

## ⚡ Vercel Build, Database, and Deployment Configuration

This application runs on Vercel's Next.js runtime and uses PostgreSQL through Prisma. The application build and the database schema update are separate operations: a successful `next build` does **not** update the database.

### 1. Import the repository into Vercel

In **Vercel → Project → Settings → Build and Deployment**, use these settings:

| Setting | Value |
| :--- | :--- |
| Framework Preset | `Next.js` |
| Root Directory | Repository root (`./`) |
| Node.js Version | `22.x` |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | Leave the override disabled; the Next.js preset manages `.next` |

`npm run build` runs `prisma generate` before `next build`. Do not select `npm run vercel-build`: that script only runs `next build` and relies on `postinstall` to have generated Prisma Client.

Node.js 22 is supported by Vercel and avoids relying on the Node.js 20 runtime that Vercel is deprecating in October 2026. See [Vercel's supported Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

### 2. Configure Vercel environment variables

Add variables under **Vercel → Project → Settings → Environment Variables**. Secrets should be marked sensitive. Configure Production and Preview separately when they use different databases or provider accounts; Vercel applies environment-variable changes only to new deployments.

| Service | Variable | Required use |
| :--- | :--- | :--- |
| **Database** | `DATABASE_URL` | Runtime PostgreSQL URL used by Vercel Functions. Prefer the provider's pooled/serverless URL. |
| | `DIRECT_URL` | Direct PostgreSQL URL used by Prisma CLI schema and migration commands. It can equal `DATABASE_URL` when the provider exposes only one URL. |
| **NextAuth / Google** | `NEXTAUTH_SECRET` | Generate once with `openssl rand -base64 32`. Use a stable value in Production. |
| | `NEXTAUTH_URL` | Canonical origin, such as `https://app.example.com`. Do not include a trailing slash. |
| | `GOOGLE_CLIENT_ID` | Google OAuth client ID. |
| | `GOOGLE_CLIENT_SECRET` | Google OAuth client secret. |
| **Seedance** | `ARK_API_KEY` | Volcengine/BytePlus API key. |
| | `SEEDANCE_ENDPOINT` | Seedance API endpoint for the selected provider. |
| | `SEEDANCE_LOG_REQUESTS` | Set to `true` to log every outbound video task submission and its outcome. Off by default. |
| | `SEEDANCE_2_5_MODEL` | Seedance 2.5 model ID; defaults to `doubao-seedance-2-5-260628`. |
| | `SEEDANCE_2_5_FLASH_MODEL` | Seedance 2.5 Flash model or endpoint ID; defaults to `dreamina-seedance-2-5-flash-261115` for BytePlus. |
| | `SEEDANCE_2_0_MODEL` | Standard Seedance model ID. |
| | `SEEDANCE_2_0_FAST_MODEL` | Fast Seedance model ID. |
| | `SEEDANCE_2_0_MINI_MODEL` | Mini Seedance model ID. |
| | `WEBHOOK_URL` | Public application webhook URL when the provider requires one. |
| **Vercel Blob** | `BLOB_READ_WRITE_TOKEN` | Read/write token for generated and uploaded media. Vercel may add this automatically when Blob is connected. |
| **Volcengine assets** | `VOLCENGINE_ACCESS_KEY_ID` | Access key for the managed asset library. |
| | `VOLCENGINE_SECRET_ACCESS_KEY` | Secret key for the managed asset library. |
| | `VOLCENGINE_ASSET_GROUP_ID` | Shared asset-group ID. |
| | `VOLCENGINE_PROJECT_NAME` | Volcengine project name. |
| **Stripe** | `STRIPE_SECRET_KEY` | Stripe server secret key. |
| | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe browser publishable key. |
| | `STRIPE_WEBHOOK_SECRET` | Signing secret for the production webhook endpoint. |
| **UI** | `NEXT_PUBLIC_THEME` | Optional theme name, such as `acid-forest`, `indigo`, or `emerald`. |

To inspect Seedance submissions, set `SEEDANCE_LOG_REQUESTS=true` in the desired Vercel environment and redeploy. In Runtime Logs, filter for `SEEDANCE_HTTP_REQUEST` or `SEEDANCE_HTTP_RESPONSE` and join the two events by `correlationId`. Request logs include ordered content indexes, roles, and reference labels; response logs include the HTTP status and provider task ID or error code and field when available. By default, request logs summarize the body. To include the exact JSON body passed to `fetch`, also set `SEEDANCE_LOG_REQUEST_CONTENT=true` and redeploy. The `requestBody` field is a string containing the unmodified payload, including prompts, managed asset IDs, media URLs (including any signed query parameters), and the callback URL. HTTP headers, including the authorization header, and raw provider responses are not logged. Enable full-body logging only in a controlled environment; disable the flag and redeploy after debugging. Existing logs are not changed. These logs cover outbound task creation, not polling, webhooks, or unrelated site traffic.

For Google OAuth, add this production redirect URI in Google Cloud:

```text
https://YOUR_DOMAIN/api/auth/callback/google
```

Configure Stripe to send `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, and `payment_intent.payment_failed` to:

```text
https://YOUR_DOMAIN/api/stripe/webhook
```

For serverless traffic, use a pooled URL for `DATABASE_URL` and a direct URL for `DIRECT_URL` when the database provider supplies both. Prisma documents the distinction in [Connection pooling](https://www.prisma.io/docs/postgres/database/connection-pooling).

#### Workflow and Blob configuration

Connect a **public Vercel Blob store** to the project before deploying. The Seedance webhook records the provider URL, starts a durable Vercel Workflow, streams the remote video directly into Blob, and then replaces both `videoUrl` and `savedUrl` with the Blob URL. The managed-assets page also uploads directly from the browser to Blob, then starts a separate Workflow that registers the Blob URL with Volcengine and reconciles the remote asset status. Direct uploads avoid Vercel's 4.5 MB Function request-body limit.

No separate Workflow credentials are required on Vercel. The `workflow` package and `withWorkflow()` integration provision the managed Workflow backend during deployment. Enable **Fluid compute** under **Settings → Functions**. Workflow generates its transfer step with `maxDuration: "max"`, so Vercel assigns the longest duration supported by the project's plan; the webhook route itself remains short and only schedules the work.

Production and Preview use isolated Workflow environments. Each environment must have its own valid database and Blob variables. The current Blob store is public because browsers play the returned media URL directly; use a private Blob delivery design if generated videos must be access-controlled.

Workflow retries video transfers and safe Volcengine asset operations up to eight times. `CreateAsset` retries are deliberately limited to connection failures that prove the request was not sent, plus explicit rate limits, because the provider does not document an idempotency key for this operation; read-only status checks also retry response timeouts and server errors. Volcengine calls use exponential backoff, a 30-second connection timeout, and a 120-second total request timeout. The asset routes set `maxDuration = 300`, while Workflow-generated step functions use `maxDuration: "max"`; the effective ceiling is determined by the Vercel plan. View run state and retry failures in the project's **Workflow** dashboard. See [Vercel Workflow](https://vercel.com/docs/workflows), [Vercel Blob client uploads](https://vercel.com/docs/vercel-blob/client-upload), and [Vercel Function duration](https://vercel.com/docs/functions/configuring-functions/duration).

### 3. Apply the committed database migrations

This repository contains a committed Prisma baseline and subsequent migrations. For schema changes, generate and review a migration against the development database, then commit both the schema and migration:

1. Generate the development migration:

   ```bash
   npx prisma migrate dev --name describe_the_change
   git add prisma/schema.prisma prisma/migrations
   ```

2. Apply committed migrations to Production before the new application code runs:

   ```bash
   npx prisma migrate deploy
   ```

Prisma recommends running `migrate deploy` from CI/CD with the migration directory in source control. See [Deploying database changes with Prisma Migrate](https://docs.prisma.io/docs/orm/prisma-client/deployment/deploy-database-changes-with-prisma-migrate).

If every Vercel environment has its **own** database, configure the Vercel Build Command as:

```bash
npx prisma migrate deploy && npm run build
```

Do not use that command when Preview deployments share the Production database. In that topology, run `npx prisma migrate deploy` once in a dedicated Production release job and leave the Vercel Build Command as `npm run build`.

The `20260808120000_add_admin_pricing` migration seeds the RMB/USD price tables, sets every model's profit and discount percentages to zero, and adds immutable pricing snapshots to generations. After deployment, sign in as `dingjianrui@gmail.com` and open `/admin` to manage prices.

### 4. Deploy and verify

After the schema is synchronized or migrations are applied:

1. Trigger a new Production deployment from Vercel or run `vercel --prod`.
2. Confirm that the build log contains a successful Prisma Client generation and Next.js build.
3. Open `/api/auth/session`; a signed-out installation should return a valid JSON response rather than a database or server error.
4. Sign in with Google and create a video. Confirm that the Seedance webhook returns a `persistenceRunId`, the Workflow run completes, and the creation's final URL uses the connected Vercel Blob hostname.
5. Open Gallery and verify that the Blob-backed creation persists after a refresh.
6. Open My Assets and upload an image larger than 4.5 MB. Confirm that the browser uploads it directly to Blob, an asset-registration Workflow run starts, and its status reaches `Active`.
7. Publish the creation and confirm that it appears in the home-page Community Showcase.
8. Complete a Stripe test checkout and verify receipt of the production webhook before enabling live mode.

When an environment variable is added or changed, redeploy: existing Vercel deployments do not receive the updated value. See [Vercel environment variables](https://vercel.com/docs/environment-variables).

---

## 🛠️ Local Development

Ready to iterate locally? Setup is straightforward.

### Prerequisites

- [Node.js](https://nodejs.org/en/) 22.x
- A local PostgreSQL instance or a free cloud Database URL.

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/dingjianrui-crypto/seedancex
cd seedancex

# 2. Install dependencies
npm ci

# 3. Setup Environment
cp .env.example .env
# Open .env and insert your specific keys.

# 4. Apply the committed migrations to the development database
npx prisma migrate deploy

# 5. Start the Development Server
npm run dev
```

The graphical console should now be heavily responsive on `http://localhost:3000`.

---

_Seedance Generator: A modular, mobile-ready, production-grade AI video workspace built for creators and builders._
