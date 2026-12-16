-- Only consume responses to requests we issued to the production snapshot route.
create table nomi_editor.bias_hours (bucket bigint primary key, request_id bigint, requested timestamptz, snapshot jsonb);
revoke all on nomi_editor.bias_hours from public,anon,authenticated;
create function nomi_editor.collect_bias() returns void language plpgsql security definer set search_path='' as $$
declare h bigint:=floor(extract(epoch from now())/3600);
 r record; doc jsonb;
begin
 if not pg_try_advisory_xact_lock(1640081) then return; end if;
 for r in select b.bucket, n.content from nomi_editor.bias_hours b join net._http_response n on n.id=b.request_id
 where b.snapshot is null and b.bucket>=h-1 and n.status_code=200 loop
   begin
    doc:=r.content::jsonb;
    if floor((doc->>'at')::bigint/3600000)=r.bucket and jsonb_typeof(doc->'signals')='object'
       and doc->'signals' ?& array['XAUUSD','BTCUSD','GBPUSD','EURUSD','USDJPY','USOIL','XAGUSD'] then
      update nomi_editor.bias_hours set snapshot=doc where bucket=r.bucket;
    end if;
   exception when data_exception then null;
   end;
 end loop;
 if not exists(select from nomi_editor.bias_hours where bucket=h and (snapshot is not null or requested>now()-interval '4 minutes')) then
  insert into nomi_editor.bias_hours(bucket,requested,request_id)
  values(h,now(),net.http_get(url:='https://nomi-pied.vercel.app/api/bias-snapshot',timeout_milliseconds:=58000))
  on conflict(bucket) do update set requested=excluded.requested,request_id=excluded.request_id;
 end if;
end $$;
revoke all on function nomi_editor.collect_bias() from public,anon,authenticated;
create function public.bias_hours() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(snapshot order by bucket),'[]'::jsonb) from nomi_editor.bias_hours
 where snapshot is not null and bucket>=floor(extract(epoch from now())/3600)-8760
$$;
revoke all on function public.bias_hours() from public;
grant execute on function public.bias_hours() to anon,authenticated;
select cron.schedule('nomi-bias-hourly','*/5 * * * *','select nomi_editor.collect_bias()');
