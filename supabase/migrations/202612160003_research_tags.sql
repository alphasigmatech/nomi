-- Apply defaults to existing research and to automated and MCP posts.
create function public.initial_research_tags(kind text, title text)
returns text[] language sql immutable set search_path='' as $$
 select case
   when title ~* '\mreplay\M' then array[case when kind='Mapping' then 'Technical' else 'Market Outlook' end,'Replay']
   when kind='Mapping' or title ~* '\m(resistance|support|breakout)\M' then array['Technical']
   when kind='Signal' then array['Signal']
   when title ~* 'day ahead|final hour|release|retail sales|\m(CPI|PPI|payrolls)\M' then array['Fundamental','Economic Event']
   when title ~* '\mnews\M' then array['News']
   else array['Market Outlook'] end
$$;
alter table public.research_posts add column tags text[];
update public.research_posts set tags=public.initial_research_tags(kind,title);
alter table public.research_posts alter column tags set not null,
 add constraint valid_research_tags check (cardinality(tags) between 1 and 7
 and tags <@ array['Technical','Fundamental','Economic Event','Market Outlook','Signal','Replay','News']);

create function public.tag_new_research() returns trigger language plpgsql set search_path='' as $$
begin
 new.tags:=coalesce(new.tags,public.initial_research_tags(new.kind,new.title));
 return new;
end $$;
create trigger tag_new_research before insert on public.research_posts
 for each row execute function public.tag_new_research();

-- Keep tags in the same version-checked transaction as the card and content.
create or replace function public.save_research_card(p_post jsonb,p_card jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 if auth.uid() is null or not public.is_nomi_admin() then raise exception 'administrator required'; end if;
 target:=public.save_research((p_post->>'id')::uuid,(p_post->>'version')::integer,p_post->>'title',p_post->>'category',p_post->>'instrument',p_post->>'kind',p_post->>'content',p_post->>'status');
 insert into public.research_cards as old(post_id,revision,summary,sentiment,timeframe,featured,approved,public_chart,chart)
 values(target,(p_post->>'version')::integer+1,trim(p_card->>'summary'),p_card->>'sentiment',trim(p_card->>'timeframe'),(p_card->>'featured')::boolean,(p_card->>'approved')::boolean,(p_card->>'public_chart')::boolean,p_card->>'chart')
 on conflict(post_id) do update set revision=excluded.revision,summary=excluded.summary,sentiment=excluded.sentiment,timeframe=excluded.timeframe,featured=excluded.featured,approved=excluded.approved,public_chart=excluded.public_chart,chart=case when p_card?'chart' then excluded.chart else old.chart end;
 if p_post ? 'tags' then
   update public.research_posts
   set tags=array(select distinct value from jsonb_array_elements_text(p_post->'tags') order by value)
   where id=target;
 end if;
 return target;
end $$;
