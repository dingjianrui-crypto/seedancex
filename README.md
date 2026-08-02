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
| | `SEEDANCE_2_0_MODEL` | Standard Seedance model ID. |
| | `SEEDANCE_2_0_FAST_MODEL` | Fast Seedance model ID. |
| | `SEEDANCE_2_0_MINI_MODEL` | Mini Seedance model ID. |
| | `SEEDANCE_PRICING_MODE` | `RMB` or `USD`; defaults to `RMB`. |
| | `CREDIT_PROFIT_FACTOR` | Credit multiplier; defaults to `1.2`. |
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

### 3. Initialize or synchronize the database before deploying

#### Current repository workflow: Prisma schema sync

This repository currently does not contain a committed `prisma/migrations` history, and `.gitignore` excludes that directory. Therefore, `prisma migrate deploy` is **not** the correct first command for an existing database; it will fail with Prisma error `P3005` when the database already contains tables.

For the first deployment, link the Vercel project and synchronize the schema once from a trusted administrator machine:

```bash
npm install --global vercel
vercel link
vercel env run -e production -- npx prisma db push
```

Then confirm that the database and `prisma/schema.prisma` have no differences:

```bash
vercel env run -e production -- \
  npx prisma migrate diff \
  --from-config-datasource \
  --to-schema prisma/schema.prisma \
  --exit-code
```

The verification exits with code `0` when the schemas match and code `2` when differences remain.

Review every schema change before running `db push` against Production. Never add `--accept-data-loss` to an automated command. Prisma recommends `db push` for schema prototyping rather than long-term production migration management, so adopt the migration workflow below as the project matures.

#### Recommended long-term workflow: committed Prisma migrations

For an existing production database, first verify that it matches `prisma/schema.prisma`, then [baseline the database](https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining):

1. Remove `/prisma/migrations` from `.gitignore`.
2. Create and review the baseline SQL:

   ```bash
   mkdir -p prisma/migrations/0_init
   npx prisma migrate diff \
     --from-empty \
     --to-schema prisma/schema.prisma \
     --script > prisma/migrations/0_init/migration.sql
   ```

3. Mark only that baseline as already applied to the existing Production database:

   ```bash
   vercel env run -e production -- \
     npx prisma migrate resolve --applied 0_init
   ```

4. Commit the baseline. For later schema changes, create migrations against a development database and commit them:

   ```bash
   npx prisma migrate dev --name describe_the_change
   git add prisma/schema.prisma prisma/migrations
   ```

5. Apply committed migrations in a CI release job before the Vercel Production deployment:

   ```bash
   npx prisma migrate deploy
   ```

Prisma recommends running `migrate deploy` from CI/CD with the migration directory in source control. See [Deploying database changes with Prisma Migrate](https://docs.prisma.io/docs/orm/prisma-client/deployment/deploy-database-changes-with-prisma-migrate).

If every Vercel environment has its **own** database and committed migration history, the Vercel Build Command can instead be:

```bash
npx prisma migrate deploy && npm run build
```

Do not use that command when Preview deployments share the Production database: concurrent preview builds could attempt to migrate Production. A dedicated migration CI job is safer.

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

# 4. Initialize the development database schema
npx prisma generate
npx prisma db push

# 5. Start the Development Server
npm run dev
```

The graphical console should now be heavily responsive on `http://localhost:3000`.

---

_Seedance v2.0 Generator: A modular, mobile-ready, production-grade AI video workspace built for creators and builders._
