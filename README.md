# Proofmark MVP

**Every Purchase. Properly Documented.**

Proofmark is a mobile-first digital receipt and product-protection platform. Retailers record sales, issue digital receipts, and maintain product/warranty records. Customers can open receipts without installing an app.

## Stack
- React 19, TypeScript, Vite, Tailwind CSS
- Supabase Auth, PostgreSQL, Storage and Edge Functions
- Netlify continuous deployment from GitHub

## Development
1. Use Node.js 20 or later.
2. Copy `.env.example` to `.env` and configure the Supabase URL and publishable key.
3. Run `npm install`.
4. Run `npm run dev`.
5. Run `npm test` and `npm run build` before deploying.

## Netlify
Build command: `npm run build`  
Publish directory: `dist`

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Netlify environment variables. Never expose a Supabase service-role key in browser code or any `VITE_` variable.

## Database integration gate
The Stitch export includes a standalone migration with a second `profiles` table and a separate retailer-membership model. The existing Supabase project already has `profiles`, `businesses`, `business_memberships`, and `business_invitations`. Do not apply the standalone migration unchanged. Reconcile the tenant model and RLS before enabling live registrations or sales.

## Security and release requirements
- Enforce tenant isolation with PostgreSQL RLS.
- Use unpredictable public receipt tokens and return only approved fields.
- Keep receipts immutable; record refunds/cancellations separately.
- Make receipt delivery idempotent and retryable without duplicating sales.
- Verify cross-tenant access, checkout calculations, public-token security and delivery retries before launch.

The application is not production-ready until the database integration and acceptance tests pass.
