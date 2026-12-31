-- Resolution activity timeline for Our 2027
create table if not exists public.resolution_updates (
  id uuid primary key default gen_random_uuid(),
  resolution_id uuid not null references public.resolutions(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  entry_type text not null default 'progress' check (entry_type in ('progress','comment')),
  body text not null default '',
  numeric_value numeric,
  created_at timestamptz not null default now(),
  constraint resolution_updates_has_content check (char_length(trim(body)) > 0 or numeric_value is not null)
);

alter table public.resolution_updates enable row level security;

drop policy if exists "read resolution updates" on public.resolution_updates;
create policy "read resolution updates" on public.resolution_updates
for select to authenticated
using (public.can_access_resolution(resolution_id));

drop policy if exists "add permitted resolution updates" on public.resolution_updates;
create policy "add permitted resolution updates" on public.resolution_updates
for insert to authenticated
with check (
  author_id = auth.uid()
  and exists (
    select 1 from public.resolutions r
    where r.id = resolution_id
      and public.can_access_resolution(r.id)
      and r.allow_progress_updates = true
      and (r.progress_update_permission = 'both' or r.created_by = auth.uid())
      and (entry_type <> 'comment' or r.allow_comments = true)
  )
);

grant select, insert on public.resolution_updates to authenticated;
