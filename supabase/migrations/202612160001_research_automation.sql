create schema nomi_editor;
revoke all on schema nomi_editor from public,anon,authenticated;
create table nomi_editor.settings (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false, sessions boolean not null default true,
 events boolean not null default true, previews boolean not null default true
);
insert into nomi_editor.settings default values;
create table nomi_editor.jobs (
 id bigint generated always as identity primary key, started timestamptz default now(),
 ticket uuid unique, lease uuid unique, message text not null default 'Waiting for worker'
);
create table nomi_editor.reports (
 slot text primary key, post_id uuid unique not null references public.research_posts(id),
 issued timestamptz not null default now(), baseline numeric not null,
 forecast text not null check(forecast in ('higher','lower','uncertain')),
 observed numeric, observation_date date
);
revoke all on all tables in schema nomi_editor from public,anon,authenticated;

create function public.research_automation_admin(settings jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.jwt()->>'client_id' is not null or not public.is_nomi_admin() then raise exception 'admin required'; end if;
 if settings is not null then
  update nomi_editor.settings set enabled=($1->>'enabled')::boolean,sessions=($1->>'sessions')::boolean,events=($1->>'events')::boolean,previews=($1->>'previews')::boolean;
  update nomi_editor.jobs set ticket=null,lease=null,message='Cancelled by settings change' where ticket is not null or lease is not null;
  insert into nomi_editor.jobs(message) values ('Settings changed by administrator');
 end if;
 return jsonb_build_object(
 'settings',(select to_jsonb(s)-'singleton' from nomi_editor.settings s),
 'logs',(select coalesce(jsonb_agg(t),'[]') from (select started,message from nomi_editor.jobs order by id desc limit 12)t),
 'reports',(select coalesce(jsonb_agg(t),'[]') from (select p.id,p.title,p.status,r.forecast,r.baseline,r.observation_date,r.observed from nomi_editor.reports r join public.research_posts p on p.id=r.post_id order by issued desc limit 20)t),
 'scores',(select jsonb_build_object('evaluated',count(*),'correct',count(*) filter(where (forecast='higher' and observed>baseline) or (forecast='lower' and observed<baseline))) from nomi_editor.reports where observed is not null and forecast<>'uncertain'));
end $$;
revoke all on function public.research_automation_admin(jsonb) from public,anon;
grant execute on function public.research_automation_admin(jsonb) to authenticated;

-- The scheduler can only exchange a fresh ticket once. The resulting lease
-- cannot be reused, and is revoked immediately on any admin settings change.
create function public.claim_research_job(p_ticket uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare token uuid;
begin
 update nomi_editor.jobs set ticket=null,lease=gen_random_uuid(),message='Checking sources'
 where ticket=p_ticket and started>now()-interval '2 minutes' returning lease into token;
 if token is null then raise exception 'invalid ticket'; end if;
 return (select jsonb_build_object('lease',token,'enabled',enabled,'sessions',sessions,'events',events,
 'recent',(select coalesce(jsonb_agg(slot),'[]') from nomi_editor.reports where issued>now()-interval '3 days')) from nomi_editor.settings);
end $$;
create function public.finish_research_job(p_lease uuid,p_result jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare job bigint; config nomi_editor.settings; item jsonb; target uuid; n integer:=0; reading jsonb;
begin
 select * into config from nomi_editor.settings for update;
 update nomi_editor.jobs set lease=null,message=left(p_result->>'message',250)
 where lease=p_lease and started>now()-interval '4 minutes' returning id into job;
 if job is null then raise exception 'invalid lease'; end if;
 if not config.enabled then return 0; end if;
 for reading in select value from jsonb_array_elements(p_result->'readings') order by value->>'date' loop
  update nomi_editor.reports set observed=(reading->>'value')::numeric,observation_date=(reading->>'date')::date
  where observed is null and (issued at time zone 'UTC')::date < (reading->>'date')::date
  and (reading->>'date')::date <= (now() at time zone 'UTC')::date
  and (reading->>'date')::date - (issued at time zone 'UTC')::date <= 5;
 end loop;
 for item in select value from jsonb_array_elements(p_result->'posts') loop
  if (item->>'expires')::timestamptz <= now() or exists(select 1 from nomi_editor.reports where slot=item->>'key') then continue; end if;
  insert into public.research_posts(title,category,instrument,kind,content,status,published_at)
   values(item->>'title','Commodities','XAUUSD','Analysis',item->>'content','published',now()) returning id into target;
  insert into public.research_cards(post_id,revision,summary,timeframe,approved)
   values(target,1,item->>'summary','Macro',config.previews);
  insert into public.research_audit(post_id,new_status,version) values(target,'published',1);
  insert into nomi_editor.reports(slot,post_id,baseline,forecast) values(item->>'key',target,(item->>'baseline')::numeric,item->>'forecast');
  n:=n+1;
 end loop;
 if n>0 then update nomi_editor.jobs set message='Published '||n||' · '||message where id=job; end if;
 return n;
end $$;
revoke all on function public.claim_research_job(uuid),public.finish_research_job(uuid,jsonb) from public,authenticated;
grant execute on function public.claim_research_job(uuid),public.finish_research_job(uuid,jsonb) to anon;
