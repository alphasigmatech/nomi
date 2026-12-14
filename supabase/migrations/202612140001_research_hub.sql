-- A preview belongs to one exact revision. Older editors can never publish
-- a new title under a previously approved summary.
create table public.research_cards (
 post_id uuid primary key references public.research_posts(id) on delete cascade,
 revision integer not null,
 summary text not null default '' check(length(summary)<=1600),
 sentiment text not null default 'Neutral' check(sentiment in ('Bullish','Neutral','Bearish')),
 timeframe text not null default '' check(length(timeframe)<=32),
 featured boolean not null default false,
 approved boolean not null default false,
 chart text check(length(chart)<=1500000 and left(chart,23)='data:image/webp;base64,'),
 has_chart boolean generated always as (chart is not null) stored,
 public_chart boolean not null default false,
 check(not approved or length(trim(summary))>0)
);
alter table public.research_cards enable row level security;
revoke all on public.research_cards from public,anon,authenticated;
grant select on public.research_cards to authenticated;
create policy card_editor on public.research_cards for select to authenticated using (public.is_nomi_admin());

create function public.save_research_card(p_post jsonb,p_card jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 if auth.uid() is null or not public.is_nomi_admin() then raise exception 'administrator required'; end if;
 target:=public.save_research((p_post->>'id')::uuid,(p_post->>'version')::integer,p_post->>'title',p_post->>'category',p_post->>'instrument',p_post->>'kind',p_post->>'content',p_post->>'status');
 insert into public.research_cards as old(post_id,revision,summary,sentiment,timeframe,featured,approved,public_chart,chart)
 values(target,(p_post->>'version')::integer+1,trim(p_card->>'summary'),p_card->>'sentiment',trim(p_card->>'timeframe'),(p_card->>'featured')::boolean,(p_card->>'approved')::boolean,(p_card->>'public_chart')::boolean,p_card->>'chart')
 on conflict(post_id) do update set revision=excluded.revision,summary=excluded.summary,sentiment=excluded.sentiment,timeframe=excluded.timeframe,featured=excluded.featured,approved=excluded.approved,public_chart=excluded.public_chart,chart=case when p_card?'chart' then excluded.chart else old.chart end;
 return target;
end $$;
revoke all on function public.save_research_card(jsonb,jsonb) from public,anon;
grant execute on function public.save_research_card(jsonb,jsonb) to authenticated;

create function public.list_research_previews(p_id uuid default null)
returns table(id uuid,title text,category text,instrument text,kind text,published_at timestamptz,summary text,sentiment text,timeframe text,featured boolean,has_chart boolean)
language sql stable security definer set search_path='' as $$
 select p.id,p.title,p.category,p.instrument,p.kind,p.published_at,c.summary,c.sentiment,c.timeframe,c.featured,c.public_chart and c.chart is not null
 from public.research_posts p join public.research_cards c on c.post_id=p.id and c.revision=p.version
 where p.status='published' and c.approved and (p_id is null or p.id=p_id)
 order by p.published_at desc limit 100
$$;
create function public.read_research_chart(p_id uuid)
returns text language sql stable security definer set search_path='' as $$
 select c.chart from public.research_cards c join public.research_posts p on p.id=c.post_id and p.version=c.revision
 where p.id=p_id and (
 public.is_nomi_admin() or (p.status='published' and
 ((c.approved and c.public_chart) or (auth.uid() is not null and auth.jwt()->>'client_id' is null and public.has_premium_access()))))
$$;
revoke all on function public.list_research_previews(uuid),public.read_research_chart(uuid) from public;
grant execute on function public.list_research_previews(uuid),public.read_research_chart(uuid) to anon,authenticated;

-- Computed field for PostgREST. Keep image bytes out of member lists.
create function public.has_research_chart(post public.research_posts)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.research_cards c where c.post_id=post.id and c.revision=post.version and c.has_chart and public.read_research_chart(post.id) is not null)
$$;
revoke all on function public.has_research_chart(public.research_posts) from public,anon;
grant execute on function public.has_research_chart(public.research_posts) to authenticated;
