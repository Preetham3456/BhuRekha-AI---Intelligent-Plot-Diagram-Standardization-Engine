-- Phase 10: private plot libraries. Run in Supabase SQL Editor before enabling
-- account access. Existing rows stay ownerless until the one-time claim script
-- is run for the project owner's Auth user UUID.
alter table public.plots add column if not exists owner_id uuid references auth.users(id) on delete cascade;
alter table public.plots alter column owner_id set default auth.uid();
create index if not exists plots_owner_id_idx on public.plots(owner_id);

alter table public.plots enable row level security;
drop policy if exists "Users manage their own plots" on public.plots;
create policy "Users manage their own plots" on public.plots
  for all to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Child records inherit access from their parent plot.
do $$
declare t text;
begin
  foreach t in array array['plot_versions','plot_extractions','plot_corrections','plot_sources'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('drop policy if exists %I on public.%I', 'Users manage own ' || t, t);
      execute format(
        'create policy %I on public.%I for all to authenticated using (exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = (select auth.uid()))) with check (exists (select 1 from public.plots p where p.id = plot_id and p.owner_id = (select auth.uid())))',
        'Users manage own ' || t, t
      );
    end if;
  end loop;
end $$;

-- Render objects use plot UUID as their first path segment.
update storage.buckets set public = false where id = 'renders';
drop policy if exists "Users read their plot renders" on storage.objects;
create policy "Users read their plot renders" on storage.objects
  for select to authenticated using (
    bucket_id = 'renders' and exists (
      select 1 from public.plots p
      where p.id::text = (storage.foldername(name))[1] and p.owner_id = (select auth.uid())
    )
  );
drop policy if exists "Users insert their plot renders" on storage.objects;
create policy "Users insert their plot renders" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'renders' and exists (
      select 1 from public.plots p
      where p.id::text = (storage.foldername(name))[1] and p.owner_id = (select auth.uid())
    )
  );
drop policy if exists "Users update their plot renders" on storage.objects;
create policy "Users update their plot renders" on storage.objects
  for update to authenticated using (
    bucket_id = 'renders' and exists (
      select 1 from public.plots p
      where p.id::text = (storage.foldername(name))[1] and p.owner_id = (select auth.uid())
    )
  ) with check (
    bucket_id = 'renders' and exists (
      select 1 from public.plots p
      where p.id::text = (storage.foldername(name))[1] and p.owner_id = (select auth.uid())
    )
  );
drop policy if exists "Users delete their plot renders" on storage.objects;
create policy "Users delete their plot renders" on storage.objects
  for delete to authenticated using (
    bucket_id = 'renders' and exists (
      select 1 from public.plots p
      where p.id::text = (storage.foldername(name))[1] and p.owner_id = (select auth.uid())
    )
  );
