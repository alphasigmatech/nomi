-- Only the functions below expose data. Public aliases are unrelated to login identifiers.
create table public.community_aliases (
 member uuid primary key references auth.users(id) on delete cascade,
 alias text unique not null default ('Member-'||left(gen_random_uuid()::text,8))
);
create table public.community_posts (
 id uuid primary key default gen_random_uuid(),
 author uuid not null references public.community_aliases(member) on delete cascade,
 parent uuid references public.community_posts(id) on delete cascade,
 kind text not null check(kind in ('Strategy','Prompt','Discussion','Reply')),
 title text not null check(length(title) between 3 and 110),
 content text not null check(length(content) between 10 and 3000),
 status text not null default 'pending' check(status in ('pending','published','hidden','withdrawn')),
 created timestamptz not null default now(),
 reviewed timestamptz, reviewer uuid references auth.users(id) on delete set null,
 check ((kind='Reply')=(parent is not null))
);
create index community_feed on public.community_posts(status,parent,created desc);
create index community_mine on public.community_posts(author,created desc);
create table public.community_votes (
 post uuid references public.community_posts(id) on delete cascade,
 voter uuid references auth.users(id) on delete cascade, primary key(post,voter)
);
alter table public.community_posts enable row level security;
alter table public.community_aliases enable row level security;
alter table public.community_votes enable row level security;
revoke all on public.community_posts,public.community_votes,public.community_aliases from public,anon,authenticated;

create function public.community_write(op text, target uuid default null, category text default null, heading text default null, message text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); staff boolean; item public.community_posts; result uuid;
begin
 select coalesce(raw_app_meta_data->>'nomi_role'='admin',false) into staff from auth.users
 where id=actor and email_confirmed_at is not null and (banned_until is null or banned_until<=now());
 if staff is null or auth.jwt()->>'client_id' is not null then raise exception 'Access denied' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 if target is not null then
   select * into item from public.community_posts where id=target for update;
 end if;
 if op='submit' then
   if (select count(*) from public.community_posts where author=actor and created>now()-interval '1 hour')>=12 then raise exception 'Submission limit' using errcode='P0002'; end if;
   if target is not null then
     if item.status is distinct from 'published' or item.parent is not null then raise exception 'Thread unavailable'; end if;
     category:='Reply'; heading:=item.title;
   end if;
   insert into public.community_aliases(member) values(actor) on conflict(member) do nothing;
   insert into public.community_posts(author,parent,kind,title,content)
   values(actor,target,category,btrim(heading),btrim(message)) returning id into result;
   return result;
 elsif op='withdraw' and item.author=actor and item.status<>'withdrawn' then
   update public.community_posts set status='withdrawn',title='Withdrawn',content='Post withdrawn' where id=target;
 elsif op='approve' and staff and item.status='pending' and (item.parent is null or exists(select 1 from public.community_posts where id=item.parent and status='published')) then
   update public.community_posts set status='published',reviewer=actor,reviewed=now() where id=target;
 elsif op='hide' and staff and item.status in ('pending','published') then
   update public.community_posts set status='hidden',reviewer=actor,reviewed=now() where id=target;
 elsif op in ('vote','unvote') and item.status='published' and item.parent is null and item.author<>actor then
   if op='vote' then insert into public.community_votes values(target,actor) on conflict do nothing;
   else delete from public.community_votes where post=target and voter=actor; end if;
 else raise exception 'Action unavailable' using errcode='42501';
 end if;
 return target;
end $$;
revoke all on function public.community_write(text,uuid,text,text,text) from public,anon;
grant execute on function public.community_write(text,uuid,text,text,text) to authenticated;

create function public.community_read(tab text, page_no integer default 0, term text default '', thread uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid; staff boolean; result jsonb;
begin
 select id,coalesce(raw_app_meta_data->>'nomi_role'='admin',false) into actor,staff from auth.users
 where id=auth.uid() and email_confirmed_at is not null and (banned_until is null or banned_until<=now()) and auth.jwt()->>'client_id' is null;
 if (tab='mine' and actor is null) or (tab='review' and staff is not true) or page_no is null or page_no not between 0 and 10000 or length(term)>80 then
   raise exception 'Access denied' using errcode='42501';
 end if;
 if tab='leaderboard' then
   select coalesce(jsonb_agg(r),'[]') into result from (
     select a.alias,count(*) as votes from public.community_posts p
     join public.community_aliases a on a.member=p.author join public.community_votes v on v.post=p.id
     where p.status='published' and p.parent is null group by a.alias order by votes desc,a.alias limit 20
   ) r;
   return result;
 end if;
 select coalesce(jsonb_agg(r),'[]') into result from (
   select p.id,a.alias,p.kind,p.title,p.content,p.status,p.created,p.parent,
     coalesce(p.author=actor,false) as mine,
     (select count(*) from public.community_votes where post=p.id) as votes,
     exists(select 1 from public.community_votes where post=p.id and voter=actor) as voted,
     (select count(*) from public.community_posts where parent=p.id and status='published') as replies
   from public.community_posts p join public.community_aliases a on a.member=p.author
   left join public.community_posts root on root.id=p.parent
   where (p.parent is null or root.status='published') and
     case
       when tab='mine' then p.author=actor and p.status<>'withdrawn'
       when tab='review' then staff and p.status='pending'
       when tab='thread' then p.status='published' and p.parent=thread
       else p.status='published' and p.parent is null and (tab='explore' or p.kind=tab)
     end
     and strpos(lower(p.title||' '||p.content),lower(term))>0
   order by p.created desc,p.id limit 11 offset page_no*10
 ) r;
 return result;
end $$;
revoke all on function public.community_read(text,integer,text,uuid) from public;
grant execute on function public.community_read(text,integer,text,uuid) to anon,authenticated;
