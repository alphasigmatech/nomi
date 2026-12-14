-- A random reference links a guest view to a later verified session.
-- There are no browser fingerprints, IPs, email addresses or broker details here.
create table public.research_visits (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.research_posts(id) on delete cascade,
 viewed_at timestamptz not null default now(),
 member_id uuid references auth.users(id) on delete set null
);
create index research_visits_member_time on public.research_visits(member_id,viewed_at desc) where member_id is not null;
create index research_visits_post on public.research_visits(post_id);
create table public.research_actions (
 post_id uuid not null references public.research_posts(id) on delete cascade,
 action text not null check(action in ('telegram','whatsapp','facebook','copy','download')),
 clicks bigint not null default 1,
 primary key(post_id,action)
);
alter table public.research_visits enable row level security;
alter table public.research_actions enable row level security;
revoke all on public.research_visits,public.research_actions from public,anon,authenticated;

create function public.record_research_event(p_id uuid,p_action text)
returns uuid language plpgsql security definer set search_path='' as $$
declare receipt uuid;
begin
 if auth.jwt()->>'client_id' is not null or public.is_nomi_admin() or
    not exists(select 1 from public.list_research_previews(p_id) where id=p_id) then return null; end if;
 if p_action='view' then
   insert into public.research_visits(post_id,member_id) values(p_id,auth.uid()) returning id into receipt;
 else
   insert into public.research_actions as a(post_id,action) values(p_id,p_action)
   on conflict(post_id,action) do update set clicks=a.clicks+1;
 end if;
 return receipt;
end $$;

create function public.claim_research_visit(p_receipt uuid)
returns void language sql security definer set search_path='' as $$
 update public.research_visits set member_id=auth.uid()
 where id=p_receipt and member_id is null and viewed_at>=now()-interval '7 days'
 and auth.jwt()->>'client_id' is null and not public.is_nomi_admin()
 and exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null)
$$;

create function public.research_engagement()
returns table(id uuid,title text,views bigint,telegram bigint,whatsapp bigint,facebook bigint,copies bigint,downloads bigint,signups bigint,ib_submissions bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_nomi_admin() or auth.jwt()->>'client_id' is not null
 or not exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and u.raw_app_meta_data->>'nomi_role'='admin')
 then raise exception 'administrator required'; end if;
 return query
 with events as (
   select u.id as uid,u.created_at as happened,'signup' as kind from auth.users u where u.email_confirmed_at is not null
   union all
   select a.user_id,min(a.created_at),'ib' from public.ib_review_audit a where a.new_status='pending' group by a.user_id
 ), attributed as (
   select v.post_id,count(*) filter(where e.kind='signup') as joins,count(*) filter(where e.kind='ib') as submissions
   from events e cross join lateral (
     select r.post_id from public.research_visits r where r.member_id=e.uid
     and r.viewed_at between e.happened-interval '7 days' and e.happened
     order by r.viewed_at desc,r.id limit 1
   ) v group by v.post_id
 ), totals as (
   select r.post_id,count(*) as n from public.research_visits r group by r.post_id
 ), actions as (
   select a.post_id,jsonb_object_agg(a.action,a.clicks) as counts from public.research_actions a group by a.post_id
 )
 select p.id,p.title,coalesce(t.n,0),coalesce((a.counts->>'telegram')::bigint,0),
 coalesce((a.counts->>'whatsapp')::bigint,0),coalesce((a.counts->>'facebook')::bigint,0),
 coalesce((a.counts->>'copy')::bigint,0),coalesce((a.counts->>'download')::bigint,0),
 coalesce(c.joins,0),coalesce(c.submissions,0)
 from public.research_posts p left join totals t on t.post_id=p.id left join actions a on a.post_id=p.id
 left join attributed c on c.post_id=p.id
 where t.n is not null or a.counts is not null or exists(select 1 from public.research_cards rc where rc.post_id=p.id and rc.approved and rc.revision=p.version and p.status='published')
 order by t.n desc nulls last,p.published_at desc;
end $$;
revoke all on function public.record_research_event(uuid,text),public.claim_research_visit(uuid),public.research_engagement() from public,anon,authenticated;
grant execute on function public.record_research_event(uuid,text) to anon,authenticated;
grant execute on function public.claim_research_visit(uuid),public.research_engagement() to authenticated;
