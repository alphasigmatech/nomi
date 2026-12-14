create table public.daily_briefs (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null,
 symbol text not null check(symbol in ('XAUUSD','EURUSD','GBPUSD','USDJPY','BTCUSD','XAGUSD','USOIL')),
 checklist integer not null check(checklist between 0 and 127),
 thesis text not null check(length(thesis)<=1500),
 invalidation text not null check(length(invalidation)<=1000),
 version uuid not null default gen_random_uuid(),
 primary key(user_id,day,symbol)
);
alter table public.daily_briefs enable row level security;
revoke all on public.daily_briefs from public,anon,authenticated;
grant select,insert,update,delete on public.daily_briefs to authenticated;
create policy private_brief on public.daily_briefs for all to authenticated
using (auth.uid()=user_id and auth.jwt()->>'client_id' is null)
with check (auth.uid()=user_id and auth.jwt()->>'client_id' is null);
