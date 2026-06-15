# Hosting on Cloudflare

This is a duplicate of the TradeJournal app, configured to deploy to
**Cloudflare** using the [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare)
adapter. OpenNext builds the Next.js app into a Cloudflare **Worker** (with
static assets served by Cloudflare's CDN) — this is Cloudflare's current
recommended way to run Next.js, replacing the older `next-on-pages` Pages
adapter.

> Heads-up: this app runs Next.js **16**, which is very new. Confirm the
> installed `@opennextjs/cloudflare` version supports Next 16 (`npm ls
> @opennextjs/cloudflare`); bump it if the build complains. The versions in
> `package.json` are a starting point.

## 1. Install

```bash
npm install
```

## 2. Local development

```bash
npm run dev          # normal Next.js dev server
npm run preview      # build with OpenNext + run in the workerd runtime locally
```

Create `.env.local` from `.env.example` and fill in your Supabase values.

## 3. Environment variables

The app only uses **public** Supabase values:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Because they are `NEXT_PUBLIC_*`, they are inlined at **build time**. Set them
in the Cloudflare build environment (Dashboard → your project → Settings →
Variables and Secrets → *Production* and *Preview*), not just in
`wrangler.jsonc`.

## 4a. Deploy from the CLI

```bash
npx wrangler login      # one-time auth
npm run deploy          # opennextjs-cloudflare build && ... deploy
```

## 4b. Deploy via Git (Cloudflare dashboard)

1. Push this repo to GitHub (already done if you cloned the created repo).
2. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Import a
   repository** → pick this repo.
3. Build settings:
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
   - (or set the framework preset to Next.js and let it detect)
4. Add the two `NEXT_PUBLIC_*` variables for Production and Preview.
5. Deploy.

## Notes / caveats

- **Supabase** works fine from Workers — it's plain HTTPS calls from the
  browser with the anon key, plus RLS. No server secrets are required.
- **Screenshots** are stored in Supabase Storage, not Cloudflare, so the
  storage dashboard keeps working unchanged.
- `compatibility_flags` includes `nodejs_compat` (required by OpenNext).
- If you later add ISR / `revalidate`, wire an R2 or KV incremental cache in
  `open-next.config.ts` for cross-instance consistency.
