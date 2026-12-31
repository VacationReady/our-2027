# Our 2027

A mobile-first private space for a couple to plan resolutions, track individual contributions to shared goals, and keep personal or shared reflections.

## Stack

- Next.js App Router, React and TypeScript
- Supabase Auth and Postgres with Row Level Security
- Responsive, installable web app manifest

## Local setup

1. Install Node.js 20.9+.
2. Run `npm install`.
3. Create a Supabase project.
4. Run `supabase/schema.sql` in the Supabase SQL Editor for a new database.
5. Run each SQL migration in `supabase/migrations` in filename order.
6. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
7. Configure Supabase Auth Site URL and allowed redirect URLs.
8. Run `npm run dev`.

For an existing database, do not rerun the initial schema. Apply only migrations that have not already been run.

## Current functionality

- Email/password sign-up and sign-in
- Forgotten-password email flow with secure password update
- Two-person household creation and invite-code joining
- Six category-specific resolution forms
- Personal and shared resolutions
- Individual target rows for each partner on a shared resolution
- Combined totals when both partners use the same unit
- Resolution steps with completion and deletion
- Resolution status changes, editing and creator-only deletion
- Progress updates and comments
- Private and shared reflection journal with author-only editing and deletion
- Live Supabase Realtime updates across both partners' devices
- Responsive dashboard overview and installable app manifest/icon

## Database migrations

Run these once, in order, after the initial schema (skip any already successfully applied):

1. `20270101_category_specific_resolution_builder.sql`
2. `20270101_individual_resolution_targets.sql`
3. `20270101_progress_permission_policy_fix.sql`
4. `20270101_resolution_steps.sql`
5. `20270101_resolution_updates.sql`
6. `20270101_enable_dashboard_realtime.sql`

## Deployment workflow

- `main` is the production branch.
- Build and test changes on `feature/category-specific-resolution-builder`.
- Review the Vercel Preview deployment before opening a pull request.
- Merge to `main` only after preview and two-account checks pass.

## Important current limitations

- Individual target progress is a manually maintained cumulative value, not yet a dated activity log or automatically resetting weekly/monthly counter.
- Progress targets are still manually maintained cumulative values; dated entries and automatic weekly/monthly resets are not implemented.
- Live updates depend on Supabase Realtime being enabled for the tables in the new migration; notifications are not implemented.
- Reflection entries can be created, edited by their author, and deleted by their author.
- Automated end-to-end tests, offline caching and native push notifications still need implementation.
- Offline caching and native push notifications are not implemented.

## Security notes

Only the public Supabase publishable/anon key belongs in browser environment variables. Never expose a service-role key in client code or `NEXT_PUBLIC_*`. Row Level Security policies protect household, resolution, target, update, step and reflection records. Test personal/private visibility with both household accounts before production use.
