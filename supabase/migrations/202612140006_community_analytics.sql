create function public.community_analytics() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.jwt()->>'client_id' is not null or not exists (
   select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null
   and raw_app_meta_data->>'nomi_role'='admin' and (banned_until is null or banned_until<=now())
 ) then raise exception 'Administrator access required' using errcode='42501'; end if;
 return (
   with members as (
     select u.created_at, i.status,
       e.subscription_status='active' and e.subscription_expires_at>now() as subscribed
     from auth.users u
     left join public.ib_requests i on u.id=i.user_id
     left join public.member_entitlements e on u.id=e.user_id
     where u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<=now())
   )
   select jsonb_build_object(
    'asOf',now(),'total',count(*),
    'week',count(*) filter(where created_at>=now()-interval '7 days'),
    'month',count(*) filter(where created_at>=now()-interval '30 days'),
    'pending',count(*) filter(where status='pending'),
    'verified',count(*) filter(where status='verified'),
    'rejected',count(*) filter(where status='rejected'),
    'revoked',count(*) filter(where status='revoked'),
    'active',count(*) filter(where subscribed),
    'eligible',count(*) filter(where subscribed and status='verified')
   ) from members
 );
end $$;
revoke all on function public.community_analytics() from public,anon;
grant execute on function public.community_analytics() to authenticated;
