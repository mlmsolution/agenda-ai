begin;

create schema agenda_private;
revoke all on schema agenda_private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 100),
  role text not null check (role in ('ADMIN', 'USER')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index profiles_single_admin on public.profiles (role) where role = 'ADMIN';

create table public.preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  time_zone text not null default 'Europe/Rome' check (char_length(time_zone) between 1 and 80),
  work_start time not null default '09:00',
  work_end time not null default '18:00',
  work_days smallint[] not null default array[1, 2, 3, 4, 5]::smallint[]
    check (cardinality(work_days) between 1 and 7
           and array_position(work_days, null) is null
           and work_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  appointment_minutes smallint not null default 60 check (appointment_minutes in (15, 30, 45, 60, 90, 120)),
  buffer_minutes smallint not null default 0 check (buffer_minutes in (0, 5, 10, 15, 30)),
  lunch_break boolean not null default true,
  spoken_confirmation boolean not null default false,
  check (work_end > work_start)
);

create table public.quotas (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  monthly_commands integer not null default 100 check (monthly_commands between 0 and 1000)
);

create table agenda_private.invites (
  email text primary key check (
    email = lower(btrim(email)) and char_length(email) <= 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ),
  role text not null default 'USER' check (role in ('ADMIN', 'USER')),
  claimed_by uuid unique references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index invites_single_admin on agenda_private.invites (role) where role = 'ADMIN';

create table agenda_private.app_settings (
  singleton boolean primary key default true check (singleton),
  max_members integer not null default 2 check (max_members between 2 and 100),
  monthly_budget_usd numeric(8, 2) not null default 5.00 check (monthly_budget_usd >= 0),
  ai_paused boolean not null default true
);
insert into agenda_private.app_settings default values;


create function agenda_private.limit_invites()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare capacity integer;
begin
  select max_members into capacity from agenda_private.app_settings where singleton for update;
  if (select count(*) from agenda_private.invites) >= capacity then
    raise exception 'Limite utenti della beta raggiunto' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function agenda_private.limit_invites() from public, anon, authenticated;
create trigger limit_beta_invites before insert on agenda_private.invites
  for each row execute function agenda_private.limit_invites();
alter table public.profiles enable row level security;
alter table public.preferences enable row level security;
alter table public.quotas enable row level security;
alter table agenda_private.invites enable row level security;
alter table agenda_private.app_settings enable row level security;

revoke all on public.profiles, public.preferences, public.quotas from public, anon, authenticated;
revoke all on agenda_private.invites, agenda_private.app_settings from public, anon, authenticated;
grant select on public.profiles, public.preferences, public.quotas to authenticated;
grant update (work_start, work_end, work_days, appointment_minutes, buffer_minutes, lunch_break, spoken_confirmation)
  on public.preferences to authenticated;

create policy profiles_own_active on public.profiles for select to authenticated
  using (id = (select auth.uid()) and active);

-- Le policy delle tabelle figlie vedono il profilo attraverso la sua policy RLS.
create policy preferences_own_active on public.preferences for select to authenticated
  using (user_id = (select auth.uid()) and exists (select 1 from public.profiles where id = user_id));
create policy preferences_update_own_active on public.preferences for update to authenticated
  using (user_id = (select auth.uid()) and exists (select 1 from public.profiles where id = user_id))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.profiles where id = user_id));
create policy quotas_own_active on public.quotas for select to authenticated
  using (user_id = (select auth.uid()) and exists (select 1 from public.profiles where id = user_id));

create function public.agenda_before_user_created(event jsonb)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if event #>> '{user,app_metadata,provider}' = 'google' and exists (
    select 1 from agenda_private.invites i
    where i.email = lower(btrim(event #>> '{user,email}')) and i.claimed_by is null
  ) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403, 'message', 'Accesso riservato agli account Google invitati.'
  ));
end;
$$;

revoke all on function public.agenda_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.agenda_before_user_created(jsonb) to supabase_auth_admin;

create function public.agenda_claim_invite()
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  account_email text;
  account_name text;
  invitation_role text;
  existing_active boolean;
begin
  select lower(btrim(u.email)), left(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), 100)
    into account_email, account_name
  from auth.users u
  where u.id = account_id and u.email_confirmed_at is not null
    and u.raw_app_meta_data ->> 'provider' = 'google'
    and exists (
      select 1 from auth.identities i
      where i.user_id = u.id and i.provider = 'google'
        and i.identity_data ->> 'email_verified' = 'true'
        and lower(btrim(i.identity_data ->> 'email')) = lower(btrim(u.email))
    );
  if account_email is null then return false; end if;

  select p.active into existing_active from public.profiles p where p.id = account_id;
  if found then return existing_active; end if;

  select i.role into invitation_role
  from agenda_private.invites i
  where i.email = account_email and (i.claimed_by is null or i.claimed_by = account_id)
  for update;
  if not found then return false; end if;

  insert into public.profiles (id, display_name, role)
    values (account_id, coalesce(account_name, 'Utente Agenda AI'), invitation_role)
    on conflict (id) do nothing;
  insert into public.preferences (user_id) values (account_id) on conflict do nothing;
  insert into public.quotas (user_id) values (account_id) on conflict do nothing;
  update agenda_private.invites set claimed_by = account_id where email = account_email;
  select p.active into existing_active from public.profiles p where p.id = account_id;
  return existing_active;
end;
$$;

create function agenda_private.require_admin()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.active and p.role = 'ADMIN') then
    raise exception 'Accesso amministrativo richiesto' using errcode = '42501';
  end if;
end;
$$;

create function public.agenda_admin_members()
returns table (email text, user_id uuid, role text, active boolean, monthly_commands integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform agenda_private.require_admin();
  return query
    select i.email, p.id, i.role, p.active, q.monthly_commands
    from agenda_private.invites i
    left join public.profiles p on p.id = i.claimed_by
    left join public.quotas q on q.user_id = p.id
    order by i.role, i.created_at, i.email;
end;
$$;

create function public.agenda_admin_invite_user(invited_email text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform agenda_private.require_admin();
  if exists (select 1 from agenda_private.invites where email = lower(btrim(invited_email))) then return false; end if;
  insert into agenda_private.invites (email, role)
    values (lower(btrim(invited_email)), 'USER')
    on conflict (email) do nothing;
  return found;
end;
$$;

create function public.agenda_admin_update_user(member_id uuid, enabled boolean, monthly_limit integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform agenda_private.require_admin();
  update public.profiles set active = enabled where id = member_id and role = 'USER';
  if not found then return false; end if;
  update public.quotas set monthly_commands = monthly_limit where user_id = member_id;
  return true;
end;
$$;

revoke all on function agenda_private.require_admin() from public, anon, authenticated;
revoke all on function public.agenda_claim_invite(), public.agenda_admin_members(),
  public.agenda_admin_invite_user(text), public.agenda_admin_update_user(uuid, boolean, integer)
  from public, anon, authenticated;
grant execute on function public.agenda_claim_invite(), public.agenda_admin_members(),
  public.agenda_admin_invite_user(text), public.agenda_admin_update_user(uuid, boolean, integer)
  to authenticated;

commit;
