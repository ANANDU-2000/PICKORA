# Pickora

**Discover it. Love it. Shop it.** — a small affiliate product-discovery storefront with a visual admin panel.

Visitors browse curated products and buy on the original marketplace (Meesho, Amazon, Flipkart, …) through tracked affiliate links. There is **no cart, checkout, payment, inventory or order management**.

## Architecture

- **Next.js (App Router) + TypeScript + Tailwind v4**, server components and server actions.
- **PostgreSQL + Prisma 6** (`prisma/schema.prisma`, migrations in `prisma/migrations`).
- **Auth:** bcrypt password hashes, signed HTTP-only JWT session cookie (`jose`), role-based permissions (Owner / Admin / Staff). Every admin page and server action calls `requireUser(permission)`; there is no client-only gate.
- **Tracking:** Buy buttons point at `/go/<slug>`, which records a click (device, browser, referrer, source, campaign, country header if present; same visitor + product within 30 s is counted once; bots are ignored) and 302-redirects to the stored affiliate URL exactly as saved. Page views are recorded by `/api/track`.
- **Import engine** (`src/lib/import`): SSRF-safe fetcher (`src/lib/ssrf.ts`: http/https only, no credentials/odd ports, DNS resolved and private/loopback/link-local ranges refused on every redirect hop, size and time caps) → parses only publicly exposed metadata (JSON-LD, OpenGraph) → optional Gemini description/tags. When a marketplace blocks automated access, the admin is told so and a manual draft is created. It never bypasses anti-bot protection and never invents fields.
- **Analytics** are real database queries (`src/lib/stats.ts`). Clicks are *outbound clicks*, not sales or commission.

## Local setup

```bash
npm install
cp .env.example .env.local        # fill values (see below)
# DATABASE_URL must also be in .env for the Prisma CLI:
echo 'DATABASE_URL="postgresql://..."' > .env
npx prisma migrate deploy         # or: npm run db:migrate
npm run db:seed                   # categories, default permissions, homepage sections (no fake products)
npm run create-owner -- you@example.com "Your Name" "a-long-password"
npm run dev
```

No Postgres handy? `node scripts/dev-db.mjs` starts a local one (embedded-postgres) at `postgresql://pickora:pickora@localhost:54329/pickora`.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string (Neon recommended on Vercel) |
| `AUTH_SECRET` | yes | 32+ random chars for session signing |
| `SITE_URL` | recommended | Public base URL, used in share links, sitemap, canonical |
| `GEMINI_API_KEY` | optional | AI descriptions/tags. Without it the UI says "not configured" |
| `META_VERIFY_TOKEN`, `META_APP_SECRET`, `META_PAGE_ACCESS_TOKEN` | optional | Instagram DM webhook + replies |
| `BLOB_READ_WRITE_TOKEN` | optional | Reserved for image uploads; today images are added by URL |

Secrets are read only on the server; none are exposed to the browser.

## Admin

`/admin` → Overview, Products, Add product, Categories, Collections, Homepage builder, Affiliate links, Analytics (date filters + CSV), Social & DMs, Campaigns, Team (roles and configurable permissions), Settings, Activity log.

Import flow: paste URL → **Analyze** → draft created with extracted data → edit anything → **Approve & publish**. Manually edited fields are remembered; "Re-check source" only fills empty fields and reports differences instead of overwriting. Changing an affiliate URL requires an explicit confirmation tick.

## Instagram DMs

Webhook URL: `https://<your-domain>/api/meta/webhook`. Requests are rejected unless the `X-Hub-Signature-256` matches `META_APP_SECRET`. Replies go only to people who messaged first and only for keyword rules you configured; every message is logged with its status. Until Meta credentials and the Instagram messaging permission (app review) are in place, rules are saved but nothing is sent and the log shows `not_configured`.

## Deploying to Vercel

1. Create a Postgres database (Neon via Vercel Marketplace) and set `DATABASE_URL`.
2. Set `AUTH_SECRET`, `SITE_URL`, optional keys in Project → Settings → Environment Variables.
3. Run migrations against production once: `DATABASE_URL=… npx prisma migrate deploy && npm run db:seed`.
4. Create the owner: `DATABASE_URL=… npm run create-owner -- <email> "<name>" "<password>"`.
5. Deploy (`npm run build` runs `prisma generate && next build`).

Backups: use Neon's point-in-time restore / branch snapshots; export analytics anytime from the Analytics page.

## Tests

```bash
npm test                                   # unit tests: SSRF, parsing, pricing honesty, utils
BASE=http://localhost:3000 node scripts/smoke.mjs   # end-to-end against a running server + DB
```

## Known limitations

- Marketplaces such as Meesho do not offer a public product API and often block automated reads; manual entry is a first-class path.
- Image upload is by URL for now.
- Login/import rate limits are in-memory per server instance.
- Click totals are not conversions; connect your affiliate network's reports for real earnings.
