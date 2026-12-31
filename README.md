# Our 2027
A mobile-first private couples' resolutions and reflection app.

## Stack
- Next.js App Router + TypeScript
- Supabase Auth + Postgres + Row Level Security
- Responsive PWA-ready UI

## Setup
1. Install Node.js 20.9+.
2. Run `npm install`.
3. Create a Supabase project.
4. In Supabase SQL Editor, run `supabase/schema.sql`.
5. Copy `.env.example` to `.env.local` and add the Supabase Project URL and publishable/anon key.
6. In Supabase Authentication > URL Configuration, set the Site URL to your local URL and add `http://localhost:3000/**` to Redirect URLs.
7. Run `npm run dev`.

## Current MVP
- Landing, sign-up and sign-in screens
- Supabase session middleware
- Mobile-first dashboard and six agreed categories
- Create personal or shared resolutions
- Initial household, resolution, goal, milestone and reflection schema with RLS

## Next implementation steps
- Household onboarding: create a household and invite the second partner with a one-time code.
- Resolution detail screen: goals, milestones, owners, target dates and progress.
- Reflection journal with per-entry visibility.
- PWA manifest, icons and install experience.
- Live updates and partner reactions.

## Security notes
Only the public Supabase publishable/anon key belongs in the browser environment. Never put a Supabase service-role key in `NEXT_PUBLIC_*` or client code. Review the SQL policies before production deployment and enable email confirmation / appropriate auth protections.
