-- Enable Supabase Realtime for the tables used by the shared dashboard.
-- Safe to run more than once.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'resolutions',
    'resolution_updates',
    'resolution_steps',
    'resolution_targets',
    'reflections'
  ]
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end
$$;
