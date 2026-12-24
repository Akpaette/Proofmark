# Proofmark

**Every Purchase. Properly Documented.**

Proofmark is a mobile-first digital receipt and product-protection platform. Retailers record sales, issue digital receipts and keep product/warranty records. Customers can open receipts and product records without installing an app.

## Stack

- React 19, TypeScript, Vite and Tailwind CSS
- Supabase Auth, PostgreSQL, Row Level Security, Storage and Edge Functions
- GitHub + Netlify deployment

## Local development

1. Use Node.js 20 or later.
2. Copy `.env.example` to `.env`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Run `npm install`.
5. Run `npm run dev`.
6. Validate with `npm run build` and `npm test`.

## Tenant and database model

The application uses the existing Proofmark tenant foundation:

- `profiles`
- `businesses`
- `business_memberships`
- `business_invitations`

Commerce records are tenant-scoped through `business_id`. The frontend does not create a parallel `retailers` / `retailer_members` model.

Tracked migrations in `supabase/migrations/` correspond to the migration history applied to the connected Proofmark Supabase project. Apply them only to a database whose baseline includes the first two authentication/business foundation migrations.

## Important database workflows

- `create_business_for_current_user`: creates a business and owner membership for the authenticated user.
- `update_business_setup`: validates owner/admin permissions and saves business settings.
- `create_sale_for_current_user`: validates business membership and creates the sale, line items, warranties, activity records and queued delivery records atomically. A request key protects retries from duplicate sales.
- RLS policies isolate business records by active membership and role.

## Edge Functions

- `create-sale` — JWT-protected sale creation through the atomic database function.
- `public-receipt` — public, unpredictable-token lookup for receipts and product passports; returns a restricted field set.
- `dispatch-receipt` — deliberately does not mark messages as sent. A real Resend/email and WhatsApp provider adapter plus credentials are still required.

Receipt delivery records are queued independently of sale creation. A delivery failure must never undo the recorded sale.

## Netlify

The included `netlify.toml` sets:

- Build command: `npm run build`
- Publish directory: `dist`
- Node.js: `20`
- SPA fallback to `index.html`

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Netlify environment variables. Never expose the Supabase service-role key in a `VITE_*` variable or frontend bundle.

## Release gates

The app is not production-ready until:

- GitHub Actions build and unit tests pass.
- Cross-tenant RLS tests and auth/onboarding acceptance tests pass.
- Checkout and idempotency tests run against a safe test environment.
- A real email/WhatsApp provider adapter is implemented and verified.
- Public-token rate limiting, warranty-claim submission and operational recovery flows are reviewed.
- A production deployment is smoke-tested before live retailer onboarding.

Do not use real customer transactions until these release gates are complete.
