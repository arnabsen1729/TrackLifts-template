-- Run once in Supabase > SQL Editor. Replace the email first, in lower case.
create table public.records (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null check (length(key) < 80),
  value jsonb,
  t bigint not null,
  primary key (user_id, key)
);
alter table public.records enable row level security;
revoke all on public.records from anon;
grant select, insert, update on public.records to authenticated;

create policy "only me" on public.records for all to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt() ->> 'email') = 'YOUR_EMAIL@gmail.com')
  with check (user_id = (select auth.uid()) and (select auth.jwt() ->> 'email') = 'YOUR_EMAIL@gmail.com');
