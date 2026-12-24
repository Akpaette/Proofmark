# Proofmark MVP

**Every Purchase. Properly Documented.**

React + TypeScript + Vite frontend for Proofmark. The app is intended for deployment through GitHub and Netlify, with Supabase providing authentication, PostgreSQL, storage, and Edge Functions.

## Local development

1. Install Node.js 20 or later.
2. Copy `.env.example` to `.env` and set the Supabase project URL and publishable/anon key.
3. Run `npm install`.
4. Run `npm run dev`.
5. Run `npm test` and `npm run build` before deployment.

## Netlify deployment

The included `netlify.toml` configures `npm run build`, publishes `dist`, and rewrites SPA routes to `index.html`.

In Netlify, add these environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Connect the GitHub repository to Netlify and use the settings above. Do not add a Supabase service-role key to Netlify's `VITE_` variables or any browser-exposed environment variable.

## Database integration status — migration required before launch

The SQL file currently included under `supabase/migrations/` was generated for a standalone Proofmark database. The existing Proofmark Supabase project already has an earlier foundation containing `profiles`, `businesses`, `business_memberships`, and `business_invitations`. The included SQL also attempts to create `profiles` and introduces a separate `retailers` / `retailer_members` model. **Do not apply that initial migration to the existing project as-is.** It must first be reconciled with the existing business foundation, and the frontend/auth/Edge Functions must use one consistent tenant model.

The current starter includes the retailer-oriented UI and Edge Function code, but it is not yet a production-ready or fully integrated deployment. In particular, verify schema compatibility, RLS, the warranty-claim endpoint, delivery provider configuration, and all acceptance tests before enabling live retailer registrations or sales.

## Security notes

- Never commit `.env` or service-role credentials.
- Public receipt and product passport routes must expose only explicitly approved fields through server-side functions.
- Retailer tenant isolation must be enforced by database RLS and verified with cross-tenant tests.
- Receipt creation must remain atomic and idempotent; delivery failures must not roll back a saved sale.
