-- Private, owner-scoped data. The public RPCs below are the only entry points.
create schema nomi_bridge;
revoke all on schema nomi_bridge from public, anon, authenticated;
create table nomi_bridge.devices(
 owner uuid primary key references auth.users(id) on delete cascade,
 pairing bytea unique, expires timestamptz, token bytea unique,
 seen timestamptz, connected boolean not null default false, quotes jsonb not null default '{}'
);
create table nomi_bridge.bars(
 owner uuid references nomi_bridge.devices on delete cascade,
 symbol text, period int, t bigint, o float8, h float8, l float8, c float8, volume bigint,
 primary key(owner,symbol,period,t),
 check(symbol in ('XAUUSD','EURUSD','GBPUSD','USDJPY','BTCUSD','XAGUSD','USOIL')),
 check(period in (900,3600,14400,86400,604800)),
 check(t>0 and l>0 and h<=1000000000 and l<=least(o,c) and h>=greatest(o,c) and volume>=0),
 check(o is not null and h is not null and l is not null and c is not null and volume is not null)
);
alter table nomi_bridge.devices enable row level security;
alter table nomi_bridge.bars enable row level security;
revoke all on all tables in schema nomi_bridge from public,anon,authenticated;

create function nomi_bridge.admin(id uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from auth.users u where u.id=$1 and u.email_confirmed_at is not null
 and u.raw_app_meta_data->>'nomi_role'='admin' and (u.banned_until is null or u.banned_until<=now()))
$$;

create function public.nomi_bridge_admin(action text, instrument text default 'XAUUSD')
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); d nomi_bridge.devices; code text; series jsonb;
begin
 if auth.jwt()->>'client_id' is not null or not nomi_bridge.admin(uid) then raise insufficient_privilege; end if;
 if action='revoke' then
   delete from nomi_bridge.devices where owner=uid;
   return '{"paired":false}';
 elsif action='pair' then
   code:=replace(gen_random_uuid()::text,'-','');
   insert into nomi_bridge.devices(owner,pairing,expires) values(uid,sha256(convert_to(code,'UTF8')),now()+interval '10 minutes')
   on conflict(owner) do update set pairing=excluded.pairing,expires=excluded.expires
   where nomi_bridge.devices.token is null returning * into d;
   if not found then raise exception 'Already paired'; end if;
   return jsonb_build_object('code',code,'expires',d.expires,'paired',false);
 elsif action not in ('status','health') or action is null then raise exception 'Unknown command'; end if;
 select * into d from nomi_bridge.devices where owner=uid;
 if d.token is null then return '{"paired":false}'; end if;
 select jsonb_object_agg(p,items) into series from (
   select period p,jsonb_agg(jsonb_build_array(t,o,h,l,c,volume) order by t) items
   from nomi_bridge.bars where action='status' and owner=uid and symbol=instrument group by period
 ) x;
 return jsonb_build_object('paired',true,'seen',d.seen,'connected',d.connected,'quotes',d.quotes,'series',coalesce(series,'{}'),'now',now());
end $$;

create function public.nomi_bridge_push(secret text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid; digest bytea:=sha256(convert_to(secret,'UTF8')); k text; q jsonb; s text;
 p int; cutoff bigint; epoch bigint:=floor(extract(epoch from now())); cmd text:=payload->>'kind'; marks jsonb;
begin
 if secret is null or secret !~ '^[a-f0-9]{64}$' then raise insufficient_privilege; end if;
 if cmd='claim' then
   update nomi_bridge.devices set token=digest,pairing=null,expires=null
   where pairing=sha256(convert_to(payload->>'code','UTF8')) and expires>now() and token is null and nomi_bridge.admin(owner)
   returning owner into uid;
   if not found then raise insufficient_privilege; end if;
   return '{"ok":true}';
 end if;
 select owner into uid from nomi_bridge.devices where token=digest and nomi_bridge.admin(owner) for update;
 if not found then raise insufficient_privilege; end if;
 if cmd='heartbeat' then
   if jsonb_typeof(payload->'quotes') is distinct from 'object' or jsonb_typeof(payload->'connected') is distinct from 'boolean' then raise exception 'Invalid heartbeat';end if;
   for k,q in select * from jsonb_each(payload->'quotes') loop
    if k not in ('XAUUSD','EURUSD','GBPUSD','USDJPY','BTCUSD','XAGUSD','USOIL') or jsonb_array_length(q)<>3
     or jsonb_typeof(q->0)<>'number' or jsonb_typeof(q->1)<>'number' or jsonb_typeof(q->2)<>'number'
     or (q->>0)::bigint not between 1 and epoch+10 or (q->>1)::float8<=0 or (q->>2)::float8<(q->>1)::float8 or (q->>2)::float8>1000000000 then raise exception 'Invalid quote'; end if;
   end loop;
   update nomi_bridge.devices set seen=now(),connected=(payload->>'connected')::boolean,quotes=payload->'quotes' where owner=uid;
 elsif cmd='resume' then
   select jsonb_object_agg(key,t) into marks from (select symbol||':'||period as key,max(b.t) as t from nomi_bridge.bars b where owner=uid group by symbol,period) a;
   return coalesce(marks,'{}');
 elsif cmd='bars' then
   s:=payload->>'symbol'; p:=(payload->>'period')::int;
   if jsonb_typeof(payload->'bars') is distinct from 'array' or jsonb_array_length(payload->'bars') not between 1 and 500 then raise exception 'Invalid bars';end if;
   if exists(select from jsonb_array_elements(payload->'bars') r where jsonb_array_length(r)<>6 or (r->>0)::bigint+p>epoch) then raise exception 'Open bar'; end if;
   insert into nomi_bridge.bars(owner,symbol,period,t,o,h,l,c,volume)
   select uid,s,p,(r->>0)::bigint,(r->>1)::float8,(r->>2)::float8,(r->>3)::float8,(r->>4)::float8,(r->>5)::bigint from jsonb_array_elements(payload->'bars') r
   on conflict(owner,symbol,period,t) do update set o=excluded.o,h=excluded.h,l=excluded.l,c=excluded.c,volume=excluded.volume;
   select t into cutoff from nomi_bridge.bars where owner=uid and symbol=s and period=p order by t desc offset 4999 limit 1;
   if cutoff is not null then delete from nomi_bridge.bars where owner=uid and symbol=s and period=p and t<cutoff; end if;
 else raise exception 'Unknown command';end if;
 return '{"ok":true}';
end $$;
revoke all on function public.nomi_bridge_admin(text,text),public.nomi_bridge_push(text,jsonb) from public,anon,authenticated;
grant execute on function public.nomi_bridge_admin(text,text) to authenticated;
grant execute on function public.nomi_bridge_push(text,jsonb) to anon;
