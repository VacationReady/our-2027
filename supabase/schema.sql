-- Our 2027: initial secure multi-user schema
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our 2027',
  invite_code text not null unique default upper(substr(encode(gen_random_bytes(8),'hex'),1,8)),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (household_id,user_id)
);

create table public.resolutions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null default '',
  category text not null check (category in ('Health & fitness','Marriage & relationship','Parenting & family','Financial goals','Personal development','Experiences & adventures')),
  visibility text not null default 'shared' check (visibility in ('shared','personal')),
  status text not null default 'active' check (status in ('active','completed','paused','archived')),
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint personal_resolution_no_household check (visibility <> 'personal' or household_id is not null)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  resolution_id uuid not null references public.resolutions(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  description text not null default '',
  owner_id uuid references auth.users(id) on delete set null,
  target_value numeric,
  current_value numeric not null default 0,
  unit text,
  target_date date,
  status text not null default 'active' check (status in ('active','completed','paused')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.reflections (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null default '',
  visibility text not null default 'personal' check (visibility in ('shared','personal')),
  mood text,
  reflected_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_household_member(target_household uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.household_members where household_id=target_household and user_id=auth.uid()); $$;

create or replace function public.can_access_resolution(target_resolution uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.resolutions r where r.id=target_resolution and (r.created_by=auth.uid() or (r.visibility='shared' and r.household_id is not null and public.is_household_member(r.household_id)))); $$;

create or replace function public.create_household(household_name text default 'Our 2027')
returns table(household_id uuid, invite_code text)
language plpgsql security definer set search_path = public
as $$ declare h public.households; begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if exists(select 1 from public.household_members where user_id=auth.uid()) then raise exception 'You already belong to a household'; end if;
  insert into public.households(name,created_by) values(coalesce(nullif(trim(household_name),''),'Our 2027'),auth.uid()) returning * into h;
  insert into public.household_members(household_id,user_id,role) values(h.id,auth.uid(),'owner');
  return query select h.id,h.invite_code;
end $$;

create or replace function public.join_household(code text)
returns uuid language plpgsql security definer set search_path = public
as $$ declare h public.households; begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into h from public.households where invite_code=upper(trim(code));
  if h.id is null then raise exception 'Invite code not found'; end if;
  if (select count(*) from public.household_members where household_id=h.id)>=2 then raise exception 'This household already has two members'; end if;
  if exists(select 1 from public.household_members where user_id=auth.uid()) then raise exception 'You already belong to a household'; end if;
  insert into public.household_members(household_id,user_id) values(h.id,auth.uid());
  return h.id;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$ begin insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','')); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.resolutions enable row level security;
alter table public.goals enable row level security;
alter table public.milestones enable row level security;
alter table public.reflections enable row level security;

create policy "profiles read household members" on public.profiles for select to authenticated using (id=auth.uid() or exists(select 1 from public.household_members mine join public.household_members theirs on theirs.household_id=mine.household_id where mine.user_id=auth.uid() and theirs.user_id=profiles.id));
create policy "users update own profile" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy "members read household" on public.households for select to authenticated using(public.is_household_member(id));
create policy "members read membership" on public.household_members for select to authenticated using(public.is_household_member(household_id));
create policy "read visible resolutions" on public.resolutions for select to authenticated using(created_by=auth.uid() or (visibility='shared' and household_id is not null and public.is_household_member(household_id)));
create policy "create own resolutions" on public.resolutions for insert to authenticated with check(created_by=auth.uid() and (household_id is null or public.is_household_member(household_id)));
create policy "update visible resolutions" on public.resolutions for update to authenticated using(created_by=auth.uid() or (visibility='shared' and household_id is not null and public.is_household_member(household_id))) with check(created_by=auth.uid() or (visibility='shared' and household_id is not null and public.is_household_member(household_id)));
create policy "delete own resolutions" on public.resolutions for delete to authenticated using(created_by=auth.uid());
create policy "read visible goals" on public.goals for select to authenticated using(public.can_access_resolution(resolution_id));
create policy "create goals on visible resolutions" on public.goals for insert to authenticated with check(created_by=auth.uid() and public.can_access_resolution(resolution_id));
create policy "update goals on visible resolutions" on public.goals for update to authenticated using(public.can_access_resolution(resolution_id)) with check(public.can_access_resolution(resolution_id));
create policy "delete goals on visible resolutions" on public.goals for delete to authenticated using(created_by=auth.uid());
create policy "read visible milestones" on public.milestones for select to authenticated using(exists(select 1 from public.goals g where g.id=goal_id and public.can_access_resolution(g.resolution_id)));
create policy "manage milestones on visible goals" on public.milestones for all to authenticated using(exists(select 1 from public.goals g where g.id=goal_id and public.can_access_resolution(g.resolution_id))) with check(exists(select 1 from public.goals g where g.id=goal_id and public.can_access_resolution(g.resolution_id)));
create policy "read own or shared reflections" on public.reflections for select to authenticated using(author_id=auth.uid() or (visibility='shared' and household_id is not null and public.is_household_member(household_id)));
create policy "create own reflections" on public.reflections for insert to authenticated with check(author_id=auth.uid() and (household_id is null or public.is_household_member(household_id)));
create policy "update own reflections" on public.reflections for update to authenticated using(author_id=auth.uid()) with check(author_id=auth.uid());
create policy "delete own reflections" on public.reflections for delete to authenticated using(author_id=auth.uid());

grant execute on function public.create_household(text) to authenticated;
grant execute on function public.join_household(text) to authenticated;
grant select,insert,update,delete on public.profiles,public.households,public.household_members,public.resolutions,public.goals,public.milestones,public.reflections to authenticated;
