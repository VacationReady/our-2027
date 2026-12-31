-- Resolution checklist steps: add, complete, reopen and delete steps within a resolution.
create table if not exists public.resolution_steps (
  id uuid primary key default gen_random_uuid(),
  resolution_id uuid not null references public.resolutions(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.resolution_steps enable row level security;

drop policy if exists "read resolution steps" on public.resolution_steps;
create policy "read resolution steps" on public.resolution_steps
for select to authenticated
using (public.can_access_resolution(resolution_id));

drop policy if exists "add resolution steps" on public.resolution_steps;
create policy "add resolution steps" on public.resolution_steps
for insert to authenticated
with check (created_by = auth.uid() and public.can_access_resolution(resolution_id));

drop policy if exists "update resolution steps" on public.resolution_steps;
create policy "update resolution steps" on public.resolution_steps
for update to authenticated
using (public.can_access_resolution(resolution_id))
with check (public.can_access_resolution(resolution_id));

drop policy if exists "delete resolution steps" on public.resolution_steps;
create policy "delete resolution steps" on public.resolution_steps
for delete to authenticated
using (public.can_access_resolution(resolution_id));

grant select, insert, update, delete on public.resolution_steps to authenticated;
