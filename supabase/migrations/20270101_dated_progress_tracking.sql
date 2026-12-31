-- Dated progress entries with automatic lifetime totals and per-period summaries.
alter table public.resolution_targets
  add column if not exists baseline_value numeric;

update public.resolution_targets
set baseline_value = current_value
where baseline_value is null;

alter table public.resolution_targets
  alter column baseline_value set default 0,
  alter column baseline_value set not null;

create table if not exists public.resolution_progress_entries (
  id uuid primary key default gen_random_uuid(),
  resolution_id uuid not null references public.resolutions(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  amount numeric not null default 1 check (amount > 0),
  note text not null default '',
  logged_on date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists resolution_progress_entries_lookup
  on public.resolution_progress_entries (resolution_id, owner_id, logged_on desc);

alter table public.resolution_progress_entries enable row level security;

drop policy if exists "read resolution progress entries" on public.resolution_progress_entries;
create policy "read resolution progress entries"
on public.resolution_progress_entries for select to authenticated
using (public.can_access_resolution(resolution_id));

drop policy if exists "add own permitted progress entries" on public.resolution_progress_entries;
create policy "add own permitted progress entries"
on public.resolution_progress_entries for insert to authenticated
with check (
  owner_id = auth.uid()
  and exists (
    select 1 from public.resolutions r
    where r.id = resolution_id
      and public.can_access_resolution(r.id)
      and r.allow_progress_updates = true
      and (r.progress_update_permission in ('both','any_member') or r.created_by = auth.uid())
  )
);

drop policy if exists "delete own progress entries" on public.resolution_progress_entries;
create policy "delete own progress entries"
on public.resolution_progress_entries for delete to authenticated
using (owner_id = auth.uid() and public.can_access_resolution(resolution_id));

grant select, insert, delete on public.resolution_progress_entries to authenticated;

create or replace function public.refresh_resolution_target_total()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_resolution uuid;
  target_owner uuid;
begin
  target_resolution := coalesce(new.resolution_id, old.resolution_id);
  target_owner := coalesce(new.owner_id, old.owner_id);

  update public.resolution_targets rt
  set current_value = rt.baseline_value + coalesce((
    select sum(e.amount)
    from public.resolution_progress_entries e
    where e.resolution_id = target_resolution
      and e.owner_id = target_owner
  ), 0),
  updated_at = now()
  where rt.resolution_id = target_resolution
    and rt.owner_id = target_owner;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists refresh_resolution_target_total on public.resolution_progress_entries;
create trigger refresh_resolution_target_total
after insert or delete on public.resolution_progress_entries
for each row execute function public.refresh_resolution_target_total();

-- Enable live changes for all shared dashboard tables.
do $
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array[
      'resolutions',
      'resolution_updates',
      'resolution_steps',
      'resolution_targets',
      'resolution_progress_entries',
      'reflections'
    ]
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end
$;
