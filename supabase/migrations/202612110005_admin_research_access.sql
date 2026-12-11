-- Administrators may read premium research without member IB/subscription entitlements.
-- Use the current trusted role, so stale OAuth claims cannot retain administrator access.
create or replace function public.has_premium_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and (auth.jwt()->>'client_id' is null or public.mcp_permission(false))
    and (
      exists (select 1 from auth.users u where u.id = auth.uid()
        and u.raw_app_meta_data->>'nomi_role' = 'admin'
        and u.email_confirmed_at is not null
        and (u.banned_until is null or u.banned_until <= now()))
      or exists (
        select 1 from public.ib_requests i join public.member_entitlements e using(user_id)
        where i.user_id = auth.uid() and i.status = 'verified'
          and e.subscription_status = 'active' and e.subscription_expires_at > now()
      )
    )
$$;
