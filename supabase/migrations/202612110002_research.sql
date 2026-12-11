-- Research is private by default. All mutations use audited admin-only RPCs.
create table public.research_posts (
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(trim(title)) between 1 and 160),
 category text not null check (category in ('Forex','Commodities','Stocks','Crypto')),
 instrument text not null check (length(trim(instrument)) between 1 and 80),
 kind text not null check (kind in ('Analysis','Signal','Mapping')),
 content text not null check (length(trim(content)) between 1 and 50000),
 status text not null default 'draft' check (status in ('draft','published','archived')),
 version integer not null default 1,
 created_by uuid references auth.users(id) on delete set null,
 updated_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 published_at timestamptz
);
create index research_published on public.research_posts(status,published_at desc);
create table public.research_audit (
 id bigint generated always as identity primary key,
 post_id uuid not null references public.research_posts(id),
 actor_id uuid references auth.users(id) on delete set null,
 previous_status text, new_status text not null, version integer not null,
 created_at timestamptz not null default now()
);
alter table public.research_posts enable row level security;
alter table public.research_audit enable row level security;
revoke all on public.research_posts,public.research_audit from anon,authenticated;
grant select on public.research_posts,public.research_audit to authenticated;
create policy research_read on public.research_posts for select to authenticated using (
 (select public.is_nomi_admin()) or (status='published' and (select public.has_premium_access()))
);
create policy research_audit_read on public.research_audit for select to authenticated using ((select public.is_nomi_admin()));
create function public.save_research(p_id uuid,p_version integer,p_title text,p_category text,p_instrument text,p_kind text,p_content text,p_status text)
returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid; previous text; revision integer;
begin
 if auth.uid() is null or not public.is_nomi_admin() then raise exception 'admin required'; end if;
 if p_version is null or p_version < 0 or p_status is null or p_status not in ('draft','published','archived') then raise exception 'invalid request'; end if;
 if p_id is null then
  if p_version <> 0 then raise exception 'revision conflict'; end if;
  insert into public.research_posts(title,category,instrument,kind,content,status,created_by,updated_by,published_at)
  values(trim(p_title),p_category,trim(p_instrument),p_kind,trim(p_content),p_status,auth.uid(),auth.uid(),case when p_status='published' then now() end) returning id,version into target,revision;
 else
  select status,version into previous,revision from public.research_posts where id=p_id for update;
  if revision is null or revision<>p_version then raise exception 'revision conflict'; end if;
  update public.research_posts set title=trim(p_title),category=p_category,instrument=trim(p_instrument),kind=p_kind,content=trim(p_content),status=p_status,version=version+1,updated_by=auth.uid(),updated_at=now(),published_at=case when p_status='published' then coalesce(published_at,now()) else published_at end where id=p_id;
  target:=p_id; revision:=revision+1;
 end if;
 insert into public.research_audit(post_id,actor_id,previous_status,new_status,version) values(target,auth.uid(),previous,p_status,revision);
 return target;
end $$;
alter table public.member_entitlements add column version integer not null default 1;
create policy entitlement_admin_read on public.member_entitlements for select to authenticated using ((select public.is_nomi_admin()));
create table public.subscription_audit (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null,
 previous_status text, new_status text not null,
 expires_at timestamptz, note text not null check(length(trim(note)) between 1 and 500),
 created_at timestamptz not null default now()
);
alter table public.subscription_audit enable row level security;
revoke all on public.subscription_audit from anon,authenticated;
grant select on public.subscription_audit to authenticated;
create policy subscription_audit_read on public.subscription_audit for select to authenticated using ((select public.is_nomi_admin()));
create function public.set_manual_subscription(p_user_id uuid,p_version integer,p_active boolean,p_expires_at timestamptz,p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare previous text; revision integer; next_status text;
begin
 if auth.uid() is null or not public.is_nomi_admin() then raise exception 'admin required'; end if;
 if p_user_id is null or p_version is null or p_version<0 or p_active is null or p_note is null or length(trim(p_note)) not between 1 and 500 then raise exception 'invalid request'; end if;
 if not exists(select 1 from auth.users where id=p_user_id and email_confirmed_at is not null) then raise exception 'confirmed member required'; end if;
 if p_active and (p_expires_at is null or not isfinite(p_expires_at) or p_expires_at<=now()) then raise exception 'future expiry required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,1));
 select subscription_status,version into previous,revision from public.member_entitlements where user_id=p_user_id for update;
 if coalesce(revision,0)<>p_version then raise exception 'revision conflict'; end if;
 next_status:=case when p_active then 'active' else 'cancelled' end;
 insert into public.member_entitlements(user_id,subscription_status,subscription_expires_at,version)
 values(p_user_id,next_status,case when p_active then p_expires_at end,1)
 on conflict(user_id) do update set subscription_status=excluded.subscription_status,subscription_expires_at=excluded.subscription_expires_at,version=public.member_entitlements.version+1;
 insert into public.subscription_audit(user_id,actor_id,previous_status,new_status,expires_at,note)
 values(p_user_id,auth.uid(),previous,next_status,case when p_active then p_expires_at end,trim(p_note));
end $$;
create function public.search_research_members(p_email text)
returns table(user_id uuid,email text,ib_status text,subscription_status text,subscription_expires_at timestamptz,version integer)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_nomi_admin() then raise exception 'admin required'; end if;
 if p_email is null or length(trim(p_email))<3 or length(p_email)>254 then raise exception 'enter an email'; end if;
 return query select u.id,u.email::text,coalesce(i.status,'not_submitted'),coalesce(e.subscription_status,'inactive'),e.subscription_expires_at,coalesce(e.version,0)
 from auth.users u left join public.ib_requests i on i.user_id=u.id left join public.member_entitlements e on e.user_id=u.id
 where lower(u.email)=lower(trim(p_email)) and u.email_confirmed_at is not null limit 1;
end $$;
revoke all on function public.save_research(uuid,integer,text,text,text,text,text,text),public.set_manual_subscription(uuid,integer,boolean,timestamptz,text),public.search_research_members(text) from public,anon;
grant execute on function public.save_research(uuid,integer,text,text,text,text,text,text),public.set_manual_subscription(uuid,integer,boolean,timestamptz,text),public.search_research_members(text) to authenticated;
