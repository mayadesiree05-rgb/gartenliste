-- Im Supabase Dashboard: SQL Editor → New query → einfügen → Run

create table if not exists public.plants (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  seed_type    text not null check (seed_type in ('radish','carrot','sunflower','pumpkin','apple')),
  task         text not null check (char_length(task) between 1 and 200),
  bed_number   int  not null check (bed_number between 1 and 6),
  planted_at   timestamptz not null default now(),
  due_at       timestamptz not null,
  completed_at timestamptz,
  harvested_at timestamptz,
  check (due_at > planted_at)
);

create index if not exists plants_user_idx on public.plants (user_id);

-- Pro Nutzer darf ein Beet nur einmal gleichzeitig belegt sein
create unique index if not exists plants_one_per_bed
  on public.plants (user_id, bed_number) where harvested_at is null;

alter table public.plants enable row level security;

create policy "plants_select_own" on public.plants
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "plants_insert_own" on public.plants
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "plants_update_own" on public.plants
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "plants_delete_own" on public.plants
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.plants to authenticated;
