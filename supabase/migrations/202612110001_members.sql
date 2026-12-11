-- Apply in a new Supabase project's SQL editor before enabling member accounts.
create table public.member_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null,
  version integer not null default 1 check (version > 0),
  updated_at timestamptz not null default now()
);
create function public.valid_watcher_preferences(p jsonb) returns boolean language plpgsql immutable set search_path = '' as $$
declare item jsonb; c jsonb; seen text[] := '{}'; groups text[] := '{}';
begin
  if jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'items') is distinct from 'array' or jsonb_typeof(p->'categoryOrder') is distinct from 'array' or jsonb_typeof(p->'layout') is distinct from 'object' then return false; end if;
  if jsonb_array_length(p->'items') > 500 or jsonb_array_length(p->'categoryOrder') <> 4 or octet_length(p::text) > 100000 then return false; end if;
  for item in select value from jsonb_array_elements(p->'items') loop
    if jsonb_typeof(item->'symbol') is distinct from 'string' or jsonb_typeof(item->'category') is distinct from 'string' or length(item->>'symbol') > 80 or (item->>'symbol') !~ '^[A-Z0-9_]+:[A-Z0-9._!/-]+$' or not (item->>'category' = any(array['Forex','Commodities','Stocks','Crypto'])) or item->>'symbol' = any(seen) then return false; end if;
    if item->>'symbol' is null or item->>'category' is null then return false; end if;
    seen := array_append(seen, item->>'symbol');
  end loop;
  for c in select value from jsonb_array_elements(p->'categoryOrder') loop
    if jsonb_typeof(c) is distinct from 'string' or not (c #>> '{}' = any(array['Forex','Commodities','Stocks','Crypto'])) or c #>> '{}' = any(groups) then return false; end if;
    groups := array_append(groups, c #>> '{}');
  end loop;
  if jsonb_typeof(p#>'{layout,split}') is distinct from 'number' or jsonb_typeof(p#>'{layout,listHeight}') is distinct from 'number' or jsonb_typeof(p#>'{layout,chartHeight}') is distinct from 'number' then return false; end if;
  return coalesce((p#>>'{layout,split}')::numeric between 25 and 70 and (p#>>'{layout,listHeight}')::numeric between 280 and 1600 and (p#>>'{layout,chartHeight}')::numeric between 420 and 1600, false);
exception when others then return false;
end $$;
alter table public.member_preferences add constraint valid_preferences check (public.valid_watcher_preferences(preferences));
create function public.preference_revision() returns trigger language plpgsql set search_path = '' as $$
begin
  if (TG_OP = 'INSERT' and NEW.version <> 1) or (TG_OP = 'UPDATE' and NEW.version <> OLD.version + 1) then raise exception 'invalid revision'; end if;
  NEW.updated_at := now(); return NEW;
end $$;
create trigger preference_revision before insert or update on public.member_preferences for each row execute function public.preference_revision();
alter table public.member_preferences enable row level security;
create policy preferences_select on public.member_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy preferences_insert on public.member_preferences for insert to authenticated with check (user_id = (select auth.uid()));
create policy preferences_update on public.member_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update on public.member_preferences to authenticated;

create table public.ib_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  broker_name text not null check (length(broker_name) between 1 and 120),
  account_reference text not null check (account_reference ~ '^[A-Za-z0-9._-]{3,80}$'),
  status text not null default 'pending' check (status in ('pending','verified','rejected','revoked')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  review_note text not null default '' check (length(review_note) <= 500),
  version integer not null default 1
);
create table public.ib_review_audit (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  previous_status text,
  new_status text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create table public.member_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  subscription_status text not null default 'inactive' check (subscription_status in ('inactive','active','past_due','cancelled')),
  subscription_expires_at timestamptz
);
create function public.is_nomi_admin() returns boolean language sql stable set search_path = '' as $$
  select coalesce(auth.jwt()->'app_metadata'->>'nomi_role' = 'admin', false)
$$;
alter table public.ib_requests enable row level security;
alter table public.ib_review_audit enable row level security;
alter table public.member_entitlements enable row level security;
create policy ib_read on public.ib_requests for select to authenticated using (user_id = (select auth.uid()) or (select public.is_nomi_admin()));
create policy ib_audit_read on public.ib_review_audit for select to authenticated using ((select public.is_nomi_admin()));
create policy entitlement_read on public.member_entitlements for select to authenticated using (user_id = (select auth.uid()));
grant select on public.ib_requests, public.ib_review_audit, public.member_entitlements to authenticated;
-- No client insert/update policies: status transitions happen through the functions below.
create function public.submit_ib_request(p_broker text, p_reference text) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); previous text;
begin
  if uid is null then raise exception 'authentication required'; end if;
  if p_broker is null or length(p_broker) not between 1 and 120 or p_reference is null or p_reference !~ '^[A-Za-z0-9._-]{3,80}$' then raise exception 'invalid request'; end if;
  -- Serializes first submissions as well as resubmissions for one user.
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  select status into previous from public.ib_requests where user_id = uid for update;
  if previous in ('pending','verified') then raise exception 'request already pending or verified'; end if;
  insert into public.ib_requests(user_id,broker_name,account_reference) values(uid,p_broker,p_reference)
    on conflict (user_id) do update set broker_name = excluded.broker_name, account_reference = excluded.account_reference, status = 'pending', submitted_at = now(), reviewed_at = null, reviewed_by = null, review_note = '', version = public.ib_requests.version + 1;
  insert into public.ib_review_audit(user_id,actor_id,previous_status,new_status) values(uid,uid,previous,'pending');
end $$;
create function public.review_ib_request(p_user_id uuid, p_version integer, p_action text, p_note text) returns void language plpgsql security definer set search_path = '' as $$
declare previous text; revision integer; next_status text;
begin
  if auth.uid() is null or not public.is_nomi_admin() then raise exception 'admin required'; end if;
  if p_user_id is null or p_version is null or p_version < 1 or p_action is null or p_note is null or length(p_note) > 500 or p_action not in ('approve','reject','revoke') then raise exception 'invalid review'; end if;
  if p_action in ('reject','revoke') and length(trim(p_note)) = 0 then raise exception 'a reason is required'; end if;
  select status,version into previous,revision from public.ib_requests where user_id = p_user_id for update;
  if revision is null or revision <> p_version then raise exception 'review conflict'; end if;
  if (p_action in ('approve','reject') and previous <> 'pending') or (p_action = 'revoke' and previous <> 'verified') then raise exception 'invalid transition'; end if;
  next_status := case p_action when 'approve' then 'verified' when 'reject' then 'rejected' else 'revoked' end;
  update public.ib_requests set status = next_status, reviewed_by = auth.uid(), reviewed_at = now(), review_note = trim(p_note), version = version + 1 where user_id = p_user_id;
  insert into public.ib_review_audit(user_id,actor_id,previous_status,new_status,note) values(p_user_id,auth.uid(),previous,next_status,trim(p_note));
end $$;
create function public.has_premium_access() returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.ib_requests i join public.member_entitlements e using(user_id)
    where i.user_id = auth.uid() and i.status = 'verified' and e.subscription_status = 'active' and e.subscription_expires_at > now()
  )
$$;
revoke all on function public.submit_ib_request(text,text), public.review_ib_request(uuid,integer,text,text), public.has_premium_access() from public, anon;
grant execute on function public.submit_ib_request(text,text), public.review_ib_request(uuid,integer,text,text), public.has_premium_access() to authenticated;
-- Set admin app_metadata only through Supabase's trusted Admin API. Never use user_metadata for roles.
