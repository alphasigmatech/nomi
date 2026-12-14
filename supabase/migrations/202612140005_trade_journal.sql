create table public.trade_journal (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 trade_date date not null,
 symbol text not null check(symbol ~ '^[A-Z0-9][A-Z0-9._:/!-]{0,39}$'),
 side text not null check(side in ('Long','Short')),
 entry text not null check(entry ~ '^[0-9]{1,14}([.][0-9]{1,12})?$' and entry::numeric>0),
 exit text check(exit ~ '^[0-9]{1,14}([.][0-9]{1,12})?$' and exit::numeric>0),
 notes text not null default '' check(length(notes)<=3000),
 version integer not null default 1 check(version>0),
 created_at timestamptz not null default now()
);
create index journal_history on public.trade_journal(user_id,trade_date desc,created_at desc,id desc);
alter table public.trade_journal enable row level security;
revoke all on public.trade_journal from public,anon,authenticated;
grant select,insert,update,delete on public.trade_journal to authenticated;
create policy private_journal on public.trade_journal for all to authenticated
 using (auth.uid()=user_id and auth.jwt()->>'client_id' is null)
 with check (auth.uid()=user_id and auth.jwt()->>'client_id' is null);
