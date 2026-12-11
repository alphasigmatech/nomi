-- Limit consent and resource-specific token claims to explicitly registered ChatGPT clients.
create table public.mcp_oauth_clients(client_id text primary key, enabled boolean not null default true);
alter table public.mcp_oauth_clients enable row level security;
revoke all on public.mcp_oauth_clients from public,anon,authenticated;
grant select on public.mcp_oauth_clients to supabase_auth_admin;
create policy hook_client_lookup on public.mcp_oauth_clients for select to supabase_auth_admin using(true);
create function public.is_nomi_mcp_client(p_client_id text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.mcp_oauth_clients where client_id=p_client_id and enabled)
$$;
revoke all on function public.is_nomi_mcp_client(text) from public,anon;
grant execute on function public.is_nomi_mcp_client(text) to authenticated;
create or replace function public.set_mcp_connection(p_client_id text,p_client_name text,p_drafts boolean,p_revoke boolean default false) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.jwt()->>'client_id' is not null then raise exception 'web session required'; end if;
 if p_client_id is null or length(p_client_id) not between 1 and 200 or p_client_name is null or p_drafts is null or p_revoke is null then raise exception 'invalid connection'; end if;
 if not p_revoke and not public.is_nomi_mcp_client(p_client_id) then raise exception 'unregistered MCP client'; end if;
 if p_revoke then
  update public.mcp_connections set revoked_at=now() where user_id=auth.uid() and client_id=p_client_id;
 else
  if p_drafts and not exists(select 1 from auth.users where id=auth.uid() and raw_app_meta_data->>'nomi_role'='admin') then raise exception 'admin required for drafts'; end if;
  insert into public.mcp_connections(user_id,client_id,client_name,allow_drafts) values(auth.uid(),p_client_id,left(p_client_name,200),p_drafts)
  on conflict(user_id,client_id) do update set client_name=excluded.client_name,allow_drafts=excluded.allow_drafts,granted_at=now(),revoked_at=null;
 end if;
end $$;
create or replace function public.mcp_permission(p_draft boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.mcp_connections c join auth.users u on u.id=c.user_id
 where public.is_nomi_mcp_client(c.client_id) and c.user_id=auth.uid() and c.client_id=auth.jwt()->>'client_id' and c.revoked_at is null
 and auth.jwt()->>'aud'='https://nomi-pied.vercel.app/mcp'
 and coalesce((auth.jwt()->>'iat')::bigint,0)>=floor(extract(epoch from c.granted_at))
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
 and (not p_draft or (c.allow_drafts and u.raw_app_meta_data->>'nomi_role'='admin')))
$$;
create or replace function public.nomi_mcp_access_token_hook(event jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare claims jsonb:=event->'claims'; cid text:=coalesce(event->>'client_id',event#>>'{claims,client_id}');
begin
 if exists(select 1 from public.mcp_oauth_clients where client_id=cid and enabled) then
  claims:=jsonb_set(claims,'{aud}','"https://nomi-pied.vercel.app/mcp"'::jsonb);
  claims:=jsonb_set(claims,'{client_id}',to_jsonb(cid));
 end if;
 return jsonb_build_object('claims',claims);
end $$;
