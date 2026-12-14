begin;

create table agenda_private.assistant_usage (
  account_id uuid not null,
  command_id uuid not null,
  stage text not null check (stage in ('audio', 'intent', 'confirm')),
  created_at timestamptz not null default now(),
  micro_usd integer not null check (micro_usd between 0 and 10000),
  primary key (account_id, command_id, stage)
);
create index assistant_usage_month on agenda_private.assistant_usage (created_at, account_id);
alter table agenda_private.assistant_usage enable row level security;

create function public.agenda_assistant_reserve(
  member uuid, command uuid, kind text, cost integer, budget integer
) returns text language plpgsql security definer set search_path = '' as $$
declare
  quota integer;
  used integer;
  spent bigint;
  month_start timestamptz := date_trunc('month', now(), 'Europe/Rome');
begin
  if kind is null or kind not in ('audio', 'intent', 'confirm') or cost is null
     or budget is null or budget not between 0 and 5000000 or cost not between 0 and 10000
     or (kind = 'confirm' and cost <> 0) then return 'invalid'; end if;

  perform pg_catalog.pg_advisory_xact_lock(61111000200);
  select least(q.monthly_commands, 100) into quota from public.quotas q
    join public.profiles p on p.id = q.user_id where p.id = member and p.active;
  if not found then return 'inactive'; end if;

  if exists (select 1 from agenda_private.assistant_usage
    where account_id = member and command_id = command and stage = kind) then return 'duplicate'; end if;
  if kind = 'audio' and exists (select 1 from agenda_private.assistant_usage
    where account_id = member and command_id = command and stage = 'intent') then return 'duplicate'; end if;

  if kind <> 'confirm' then
    if not exists (select 1 from agenda_private.assistant_usage where account_id = member
      and command_id = command and created_at >= month_start and stage <> 'confirm') then
      select count(distinct command_id) into used from agenda_private.assistant_usage
        where account_id = member and created_at >= month_start and stage <> 'confirm';
      if used >= quota then return 'quota'; end if;
    end if;
    select coalesce(sum(micro_usd), 0) into spent from agenda_private.assistant_usage;
    if spent + cost > budget then return 'budget'; end if;
  end if;
  insert into agenda_private.assistant_usage(account_id, command_id, stage, micro_usd)
    values (member, command, kind, cost);
  return 'ok';
end;
$$;

create function public.agenda_assistant_settle(member uuid, command uuid, kind text, cost integer)
returns void language sql security definer set search_path = '' as $$
  update agenda_private.assistant_usage set micro_usd = cost
    where account_id = member and command_id = command and stage = kind and cost between 0 and micro_usd;
$$;

create function public.agenda_assistant_usage()
returns table (commands bigint, estimated_micro_usd bigint, monthly_limit integer)
language sql stable security definer set search_path = '' as $$
  select count(distinct u.command_id), coalesce(sum(u.micro_usd), 0), least(q.monthly_commands, 100)
  from public.profiles p join public.quotas q on q.user_id = p.id
  left join agenda_private.assistant_usage u on u.account_id = p.id and u.stage <> 'confirm'
    and u.created_at >= date_trunc('month', now(), 'Europe/Rome')
  where p.id = (select auth.uid()) and p.active
  group by q.monthly_commands;
$$;

revoke all on function public.agenda_assistant_reserve(uuid,uuid,text,integer,integer),
  public.agenda_assistant_settle(uuid,uuid,text,integer), public.agenda_assistant_usage()
  from public, anon, authenticated;
grant execute on function public.agenda_assistant_reserve(uuid,uuid,text,integer,integer),
  public.agenda_assistant_settle(uuid,uuid,text,integer) to service_role;
grant execute on function public.agenda_assistant_usage() to authenticated;

commit;
