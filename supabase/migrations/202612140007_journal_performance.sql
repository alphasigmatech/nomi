create function public.journal_performance(days integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
 with outcomes as (
   select symbol, side, (exit::numeric-entry::numeric)*case side when 'Long' then 1 else -1 end as move
   from public.trade_journal
   where user_id=auth.uid() and trade_date<=current_date
     and (days=0 or (days in (7,30,90) and trade_date>current_date-days))
 ), counts as (
   select symbol,side,count(*) filter(where move is null) as open,
     count(*) filter(where move>0) as favourable,count(*) filter(where move<0) as adverse,
     count(*) filter(where move=0) as flat from outcomes group by symbol,side
 )
 select jsonb_build_object('date',current_date,'rows',coalesce(jsonb_agg(counts order by symbol,side),'[]'::jsonb)) from counts
$$;
revoke all on function public.journal_performance(integer) from public,anon;
grant execute on function public.journal_performance(integer) to authenticated;
