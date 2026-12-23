-- Only explicit, signed-in actions can add to either table.
-- The existing shared list and administrator memberships remain unchanged.
create table public.openwave_private_favourites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  channel_key text not null check (channel_key ~ '^id:[A-Za-z0-9._+@-]{1,180}[|]([a-z]{2})?$'),
  created_at timestamptz not null default now(),
  primary key (user_id, channel_key)
);
alter table public.openwave_private_favourites enable row level security;
revoke all on public.openwave_private_favourites from public, anon, authenticated;
grant select, delete on public.openwave_private_favourites to authenticated;
grant insert (channel_key) on public.openwave_private_favourites to authenticated;

create policy "read own stars" on public.openwave_private_favourites
  for select to authenticated using (user_id = (select auth.uid()));
create policy "save own stars" on public.openwave_private_favourites
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "remove own stars" on public.openwave_private_favourites
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.openwave_suggestions (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  channel_key text not null check (channel_key ~ '^id:[A-Za-z0-9._+@-]{1,180}[|]([a-z]{2})?$'),
  created_at timestamptz not null default now(),
  primary key (user_id, channel_key)
);
create index openwave_suggestions_by_channel on public.openwave_suggestions (channel_key);
alter table public.openwave_suggestions enable row level security;
revoke all on public.openwave_suggestions from public, anon, authenticated;
grant insert (channel_key), select (channel_key, created_at), delete on public.openwave_suggestions to authenticated;

create policy "submit one suggestion per channel" on public.openwave_suggestions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "admins review suggestions" on public.openwave_suggestions
  for select to authenticated using (exists (
    select 1 from public.openwave_admins where user_id = (select auth.uid())
  ));
create policy "admins dismiss suggestions" on public.openwave_suggestions
  for delete to authenticated using (exists (
    select 1 from public.openwave_admins where user_id = (select auth.uid())
  ));
