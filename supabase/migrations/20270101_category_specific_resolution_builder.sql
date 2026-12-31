-- Stage 1: category-specific resolution builder
-- Additive only: existing resolutions and the live app continue to work.

alter table public.resolutions
  add column if not exists measurement_type text not null default 'completion',
  add column if not exists success_criteria jsonb not null default '{}'::jsonb,
  add column if not exists category_details jsonb not null default '{}'::jsonb,
  add column if not exists tracking_frequency text,
  add column if not exists allow_comments boolean not null default true,
  add column if not exists allow_progress_updates boolean not null default true,
  add column if not exists progress_update_permission text not null default 'both';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'resolutions_measurement_type_check'
      and conrelid = 'public.resolutions'::regclass
  ) then
    alter table public.resolutions
      add constraint resolutions_measurement_type_check
      check (measurement_type in ('frequency','numeric','milestone','completion','reflection','custom'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'resolutions_progress_update_permission_check'
      and conrelid = 'public.resolutions'::regclass
  ) then
    alter table public.resolutions
      add constraint resolutions_progress_update_permission_check
      check (progress_update_permission in ('both','owner','any_member'));
  end if;
end $$;

comment on column public.resolutions.success_criteria is
  'Structured success measurement configuration, stored as JSON.';
comment on column public.resolutions.category_details is
  'Category-specific answers from the resolution builder, stored as JSON.';
