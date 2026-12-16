create extension if not exists pg_cron;
create extension if not exists pg_net;
create function nomi_editor.dispatch(probe boolean default false)
returns void language plpgsql security definer set search_path='' as $$
declare credential uuid:=gen_random_uuid();
begin
 if not (select enabled from nomi_editor.settings for update) and not probe then return; end if;
 delete from nomi_editor.jobs where started<now()-interval '30 days';
 update nomi_editor.jobs set message='Worker timed out',ticket=null,lease=null where started<now()-interval '4 minutes' and (ticket is not null or lease is not null);
 insert into nomi_editor.jobs(ticket) values(credential);
 perform net.http_post(url:='https://nomi-pied.vercel.app/api/research/automation/run',body:=jsonb_build_object('ticket',credential),timeout_milliseconds:=58000);
end $$;
revoke all on function nomi_editor.dispatch(boolean) from public,anon,authenticated;
select cron.schedule('nomi-research','*/15 * * * *','select nomi_editor.dispatch()');
