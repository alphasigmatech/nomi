-- OAuth clients are deliberately less privileged than the user's web session.
create table public.mcp_connections (
 user_id uuid not null references auth.users(id) on delete cascade,
 client_id text not null check(length(client_id) between 1 and 200),
 client_name text not null check(length(client_name)<=200),
 allow_drafts boolean not null default false,
 granted_at timestamptz not null default now(),
 revoked_at timestamptz,
 primary key(user_id,client_id)
);
alter table public.mcp_connections enable row level security;
revoke all on public.mcp_connections from anon,authenticated;
grant select on public.mcp_connections to authenticated;
create policy own_web_connections on public.mcp_connections for select to authenticated using(user_id=auth.uid() and auth.jwt()->>'client_id' is null);
create function public.set_mcp_connection(p_client_id text,p_client_name text,p_drafts boolean,p_revoke boolean default false) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.jwt()->>'client_id' is not null then raise exception 'web session required'; end if;
 if p_client_id is null or length(p_client_id) not between 1 and 200 or p_client_name is null or p_drafts is null or p_revoke is null then raise exception 'invalid connection'; end if;
 if p_revoke then
  update public.mcp_connections set revoked_at=now() where user_id=auth.uid() and client_id=p_client_id;
 else
  if p_drafts and not exists(select 1 from auth.users where id=auth.uid() and raw_app_meta_data->>'nomi_role'='admin') then raise exception 'admin required for drafts'; end if;
  insert into public.mcp_connections(user_id,client_id,client_name,allow_drafts) values(auth.uid(),p_client_id,left(p_client_name,200),p_drafts)
  on conflict(user_id,client_id) do update set client_name=excluded.client_name,allow_drafts=excluded.allow_drafts,granted_at=now(),revoked_at=null;
 end if;
end $$;
create function public.mcp_permission(p_draft boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.mcp_connections c join auth.users u on u.id=c.user_id
 where c.user_id=auth.uid() and c.client_id=auth.jwt()->>'client_id' and c.revoked_at is null
 and auth.jwt()->>'aud'='https://nomi-pied.vercel.app/mcp'
 and coalesce((auth.jwt()->>'iat')::bigint,0)>=floor(extract(epoch from c.granted_at))
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
 and (not p_draft or (c.allow_drafts and u.raw_app_meta_data->>'nomi_role'='admin')))
$$;
create or replace function public.is_nomi_admin() returns boolean language sql stable set search_path='' as $$
 select auth.jwt()->>'client_id' is null and coalesce(auth.jwt()->'app_metadata'->>'nomi_role'='admin',false)
$$;
create policy watcher_oauth_read on public.member_preferences as restrictive for select to authenticated using(auth.jwt()->>'client_id' is null or public.mcp_permission(false));
create policy watcher_web_insert on public.member_preferences as restrictive for insert to authenticated with check(auth.jwt()->>'client_id' is null);
create policy watcher_web_update on public.member_preferences as restrictive for update to authenticated using(auth.jwt()->>'client_id' is null) with check(auth.jwt()->>'client_id' is null);
create policy research_oauth_read on public.research_posts as restrictive for select to authenticated using(auth.jwt()->>'client_id' is null or (public.mcp_permission(false) and status='published' and public.has_premium_access()));
create policy ib_web_only on public.ib_requests as restrictive for all to authenticated using(auth.jwt()->>'client_id' is null) with check(auth.jwt()->>'client_id' is null);
create policy entitlements_web_only on public.member_entitlements as restrictive for all to authenticated using(auth.jwt()->>'client_id' is null) with check(auth.jwt()->>'client_id' is null);
create table public.mcp_draft_requests (
 user_id uuid not null references auth.users(id) on delete cascade,
 client_id text not null,
 request_key uuid not null,
 payload jsonb not null,
 post_id uuid not null references public.research_posts(id),
 created_at timestamptz not null default now(),
 primary key(user_id,client_id,request_key)
);
alter table public.mcp_draft_requests enable row level security;
revoke all on public.mcp_draft_requests from anon,authenticated;
create function public.save_mcp_draft(p_request_key uuid,p_title text,p_category text,p_instrument text,p_kind text,p_content text) returns uuid
language plpgsql security definer set search_path='' as $$
declare cid text:=auth.jwt()->>'client_id'; target uuid; old_payload jsonb; payload jsonb;
begin
 if not public.mcp_permission(true) then raise exception 'draft permission required'; end if;
 if p_request_key is null then raise exception 'request key required'; end if;
 payload:=jsonb_build_object('title',p_title,'category',p_category,'instrument',p_instrument,'kind',p_kind,'content',p_content);
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||cid||p_request_key::text,3));
 select r.post_id,r.payload into target,old_payload from public.mcp_draft_requests r where r.user_id=auth.uid() and r.client_id=cid and r.request_key=p_request_key;
 if target is not null then
  if old_payload<>payload then raise exception 'idempotency conflict'; end if;
  return target;
 end if;
 insert into public.research_posts(title,category,instrument,kind,content,status,created_by,updated_by)
 values(trim(p_title),p_category,trim(p_instrument),p_kind,trim(p_content),'draft',auth.uid(),auth.uid()) returning id into target;
 insert into public.research_audit(post_id,actor_id,previous_status,new_status,version) values(target,auth.uid(),null,'draft',1);
 insert into public.mcp_draft_requests(user_id,client_id,request_key,payload,post_id) values(auth.uid(),cid,p_request_key,payload,target);
 return target;
end $$;
-- OAuth tokens are bound to the Nomi resource; normal login tokens are unchanged.
create function public.nomi_mcp_access_token_hook(event jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare claims jsonb:=event->'claims'; cid text:=coalesce(event->>'client_id',event#>>'{claims,client_id}');
begin
 if cid is not null and cid<>'' then
  claims:=jsonb_set(claims,'{aud}','"https://nomi-pied.vercel.app/mcp"'::jsonb);
  claims:=jsonb_set(claims,'{client_id}',to_jsonb(cid));
 end if;
 return jsonb_build_object('claims',claims);
end $$;
revoke all on function public.nomi_mcp_access_token_hook(jsonb) from public,anon,authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.nomi_mcp_access_token_hook(jsonb) to supabase_auth_admin;
revoke all on function public.set_mcp_connection(text,text,boolean,boolean),public.mcp_permission(boolean),public.save_mcp_draft(uuid,text,text,text,text,text) from public,anon;
grant execute on function public.set_mcp_connection(text,text,boolean,boolean),public.mcp_permission(boolean),public.save_mcp_draft(uuid,text,text,text,text,text) to authenticated;

create or replace function public.submit_ib_request(p_broker text, p_reference text) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); previous text;
begin
  if uid is null or auth.jwt()->>'client_id' is not null then raise exception 'web authentication required'; end if;
  if p_broker is null or length(p_broker) not between 1 and 120 or p_reference is null or p_reference !~ '^[A-Za-z0-9._-]{3,80}$' then raise exception 'invalid request'; end if;
  -- Serializes first submissions as well as resubmissions for one user.
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  select status into previous from public.ib_requests where user_id = uid for update;
  if previous in ('pending','verified') then raise exception 'request already pending or verified'; end if;
  insert into public.ib_requests(user_id,broker_name,account_reference) values(uid,p_broker,p_reference)
    on conflict (user_id) do update set broker_name = excluded.broker_name, account_reference = excluded.account_reference, status = 'pending', submitted_at = now(), reviewed_at = null, reviewed_by = null, review_note = '', version = public.ib_requests.version + 1;
  insert into public.ib_review_audit(user_id,actor_id,previous_status,new_status) values(uid,uid,previous,'pending');
end $$;
