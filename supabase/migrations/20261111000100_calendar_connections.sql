begin;

create table public.calendar_connections (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  credentials text not null check (length(credentials) between 40 and 16384),
  revision uuid not null default gen_random_uuid()
);

alter table public.calendar_connections enable row level security;
revoke all on public.calendar_connections from public, anon, authenticated;
grant select, insert, update, delete on public.calendar_connections to authenticated;

create policy calendar_connections_own_active on public.calendar_connections
  for all to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles where id = (select auth.uid()) and active
  ))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles where id = (select auth.uid()) and active
  ));

create table public.calendar_requests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  fingerprint text not null check (fingerprint ~ '^[a-f0-9]{64}$'),
  primary key (user_id, request_id)
);

alter table public.calendar_requests enable row level security;
revoke all on public.calendar_requests from public, anon, authenticated;
grant select, insert on public.calendar_requests to authenticated;

create policy calendar_requests_own_active on public.calendar_requests
  for all to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles where id = (select auth.uid()) and active
  ))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles where id = (select auth.uid()) and active
  ));

commit;
