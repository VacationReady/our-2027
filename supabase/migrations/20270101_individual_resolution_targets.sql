-- Per-partner targets and progress for shared resolutions.
create table if not exists public.resolution_targets (
  id uuid primary key default gen_random_uuid(),
  resolution_id uuid not null references public.resolutions(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  target_value numeric,
  current_value numeric not null default 0,
  unit text not null default '',
  tracking_frequency text not null default 'weekly'
    check (tracking_frequency in ('daily','weekly','monthly','yearly','once')),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint resolution_targets_one_per_person unique (resolution_id, owner_id),
  constraint resolution_targets_nonnegative check (
    (target_value is null or target_value >= 0) and current_value >= 0
  )
);

alter table public.resolution_targets enable row level security;

drop policy if exists "read resolution targets" on public.resolution_targets;
create policy "read resolution targets" on public.resolution_targets
for select to authenticated
using (public.can_access_resolution(resolution_id));

drop policy if exists "create own resolution target" on public.resolution_targets;
create policy "create own resolution target" on public.resolution_targets
for insert to authenticated
with check (
  owner_id = auth.uid()
  and public.can_access_resolution(resolution_id)
);

drop policy if exists "update own resolution target" on public.resolution_targets;
create policy "update own resolution target" on public.resolution_targets
for update to authenticated
using (owner_id = auth.uid() and public.can_access_resolution(resolution_id))
with check (owner_id = auth.uid() and public.can_access_resolution(resolution_id));

drop policy if exists "delete own resolution target" on public.resolution_targets;
create policy "delete own resolution target" on public.resolution_targets
for delete to authenticated
using (owner_id = auth.uid() and public.can_access_resolution(resolution_id));

grant select, insert, update, delete on public.resolution_targets to authenticated;

-- Backfill individual target rows for existing resolutions and their household members.
insert into public.resolution_targets (resolution_id, owner_id, target_value, unit, tracking_frequency)
select r.id, hm.user_id,
       case when r.success_criteria->>'target' ~ '^[0-9]+([.][0-9]+)?$'
            then (r.success_criteria->>'target')::numeric else null end,
       coalesce(r.success_criteria->>'unit',''),
       case when r.tracking_frequency in ('daily','weekly','monthly','yearly')
            then r.tracking_frequency else 'weekly' end
from public.resolutions r
join public.household_members hm on hm.household_id = r.household_id
where r.visibility = 'shared'
on conflict (resolution_id, owner_id) do nothing;

insert into public.resolution_targets (resolution_id, owner_id, target_value, unit, tracking_frequency)
select r.id, r.created_by,
       case when r.success_criteria->>'target' ~ '^[0-9]+([.][0-9]+)?$'
            then (r.success_criteria->>'target')::numeric else null end,
       coalesce(r.success_criteria->>'unit',''),
       case when r.tracking_frequency in ('daily','weekly','monthly','yearly')
            then r.tracking_frequency else 'weekly' end
from public.resolutions r
where r.visibility = 'personal'
on conflict (resolution_id, owner_id) do nothing;

-- Automatically create one target for each household member on new resolutions.
create or replace function public.create_resolution_member_targets()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.visibility = 'shared' and new.household_id is not null then
    insert into public.resolution_targets (resolution_id, owner_id, target_value, unit, tracking_frequency)
    select new.id, hm.user_id,
      case when new.success_criteria->>'target' ~ '^[0-9]+([.][0-9]+)?$'
           then (new.success_criteria->>'target')::numeric else null end,
      coalesce(new.success_criteria->>'unit',''),
      case when new.tracking_frequency in ('daily','weekly','monthly','yearly')
           then new.tracking_frequency else 'weekly' end
    from public.household_members hm
    where hm.household_id = new.household_id
    on conflict (resolution_id, owner_id) do nothing;
  else
    insert into public.resolution_targets (resolution_id, owner_id, target_value, unit, tracking_frequency)
    values (
      new.id, new.created_by,
      case when new.success_criteria->>'target' ~ '^[0-9]+([.][0-9]+)?$'
           then (new.success_criteria->>'target')::numeric else null end,
      coalesce(new.success_criteria->>'unit',''),
      case when new.tracking_frequency in ('daily','weekly','monthly','yearly')
           then new.tracking_frequency else 'weekly' end
    )
    on conflict (resolution_id, owner_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists create_resolution_member_targets on public.resolutions;
create trigger create_resolution_member_targets
after insert on public.resolutions
for each row execute function public.create_resolution_member_targets();

-- If the second partner joins after a shared resolution was created, create their target too.
create or replace function public.create_targets_for_new_household_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.resolution_targets (resolution_id, owner_id, target_value, unit, tracking_frequency)
  select r.id, new.user_id,
    case when r.success_criteria->>'target' ~ '^[0-9]+([.][0-9]+)?$'
         then (r.success_criteria->>'target')::numeric else null end,
    coalesce(r.success_criteria->>'unit',''),
    case when r.tracking_frequency in ('daily','weekly','monthly','yearly')
         then r.tracking_frequency else 'weekly' end
  from public.resolutions r
  where r.household_id = new.household_id and r.visibility = 'shared'
  on conflict (resolution_id, owner_id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_targets_for_new_household_member on public.household_members;
create trigger create_targets_for_new_household_member
after insert on public.household_members
for each row execute function public.create_targets_for_new_household_member();
