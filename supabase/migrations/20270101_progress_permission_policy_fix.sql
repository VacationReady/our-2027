-- Keep progress-update permissions consistent with the builder options.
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
      and (
        r.progress_update_permission in ('both','any_member')
        or (r.progress_update_permission = 'owner' and r.created_by = auth.uid())
      )
      and (entry_type <> 'comment' or r.allow_comments = true)
  )
);
