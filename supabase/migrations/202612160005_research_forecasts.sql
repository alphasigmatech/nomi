-- Explicit directional calls only. Expiry is measured from first publication.
alter table public.research_posts add column forecast jsonb,
 add constraint directional_call check(forecast is null or (
  jsonb_typeof(forecast)='object' and forecast ?& array['horizon','direction']
  and coalesce(forecast->>'horizon','') in ('M5','M15','1H','4H','1D','1W')
  and coalesce(forecast->>'direction','') in ('Bullish','Bearish')
  and not ('Replay'=any(tags))
 ));
create function public.guard_forecast() returns trigger language plpgsql set search_path='' as $$
begin
 if old.published_at is not null and old.forecast is not null and
 (old.instrument is distinct from new.instrument or old.forecast is distinct from new.forecast
  or old.published_at is distinct from new.published_at) then
  raise exception 'Published forecasts are fixed';
 end if;
 return new;
end $$;
create trigger protect_forecast before update on public.research_posts
 for each row execute function public.guard_forecast();
create or replace function public.save_research_card(p_post jsonb,p_card jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid; issued timestamptz;
begin
 if auth.uid() is null or not public.is_nomi_admin() then raise exception 'administrator required'; end if;
 select published_at into issued from public.research_posts where id=(p_post->>'id')::uuid for update;
 target:=public.save_research((p_post->>'id')::uuid,(p_post->>'version')::integer,p_post->>'title',p_post->>'category',p_post->>'instrument',p_post->>'kind',p_post->>'content',p_post->>'status');
 insert into public.research_cards as old(post_id,revision,summary,sentiment,timeframe,featured,approved,public_chart,chart)
 values(target,(p_post->>'version')::integer+1,trim(p_card->>'summary'),p_card->>'sentiment',trim(p_card->>'timeframe'),(p_card->>'featured')::boolean,(p_card->>'approved')::boolean,(p_card->>'public_chart')::boolean,p_card->>'chart')
 on conflict(post_id) do update set revision=excluded.revision,summary=excluded.summary,sentiment=excluded.sentiment,timeframe=excluded.timeframe,featured=excluded.featured,approved=excluded.approved,public_chart=excluded.public_chart,chart=case when p_card?'chart' then excluded.chart else old.chart end;
 update public.research_posts
 set forecast=case when issued is null and p_post ? 'forecast'
       then nullif(p_post->'forecast','null'::jsonb) else forecast end,
     tags=case when p_post ? 'tags'
       then array(select distinct value from jsonb_array_elements_text(p_post->'tags') order by value)
       else tags end
 where id=target;
 return target;
end $$;
