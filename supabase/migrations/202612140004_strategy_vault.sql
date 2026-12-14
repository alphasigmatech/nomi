create table public.vault_saves (
 user_id uuid references auth.users(id) on delete cascade,
 prompt_id text check (prompt_id in ('session','macro','scenario','bias','risk','review')),
 created_at timestamptz not null default now(),
 primary key(user_id,prompt_id)
);
alter table public.vault_saves enable row level security;
revoke all on public.vault_saves from public,anon,authenticated;
grant select,insert,delete on public.vault_saves to authenticated;
create policy own_prompts on public.vault_saves for all to authenticated
 using (auth.uid()=user_id and auth.jwt()->>'client_id' is null)
 with check (auth.uid()=user_id and auth.jwt()->>'client_id' is null);
