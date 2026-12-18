-- HORMYX étape 3 : séances, check-in quotidien, repas (protéines du jour).
-- Lecture : ses propres lignes. Écriture : ses propres lignes ET abonnement actif.

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  done_on date not null,
  type text not null check (type in ('bas', 'haut', 'complet', 'doux')),
  niveau smallint not null check (niveau between 1 and 6),
  duree_min smallint not null check (duree_min in (10, 15, 20)),
  created_at timestamptz not null default now()
);
create index workouts_user_day_idx on public.workouts (user_id, done_on);

create table public.checkins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  energie smallint not null check (energie between 1 and 5),
  sommeil smallint not null check (sommeil between 1 and 5),
  bouffees smallint not null check (bouffees between 1 and 5),
  humeur smallint not null check (humeur between 1 and 5),
  fringales smallint not null check (fringales between 1 and 5),
  declencheurs text[] not null default '{}'
    check (declencheurs <@ array['alcool', 'cafe_apres_14h', 'epice', 'stress', 'mauvaise_nuit']::text[]),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
create trigger checkins_touch before update on public.checkins for each row execute function public.touch_updated_at();

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on date not null,
  label text not null default '' check (char_length(label) <= 80),
  proteines_g smallint not null check (proteines_g between 0 and 200),
  legumes text check (legumes in ('oui', 'peu', 'non')),
  source text not null default 'manuel' check (source in ('manuel', 'scan')),
  created_at timestamptz not null default now()
);
create index meals_user_day_idx on public.meals (user_id, eaten_on);

alter table public.workouts enable row level security;
alter table public.checkins enable row level security;
alter table public.meals enable row level security;

create policy "seances: lecture" on public.workouts for select to authenticated using (user_id = auth.uid());
create policy "seances: ajout" on public.workouts for insert to authenticated
  with check (user_id = auth.uid() and public.is_subscriber());

create policy "checkin: lecture" on public.checkins for select to authenticated using (user_id = auth.uid());
create policy "checkin: ajout" on public.checkins for insert to authenticated
  with check (user_id = auth.uid() and public.is_subscriber());
create policy "checkin: modification" on public.checkins for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_subscriber());

create policy "repas: lecture" on public.meals for select to authenticated using (user_id = auth.uid());
create policy "repas: ajout" on public.meals for insert to authenticated
  with check (user_id = auth.uid() and public.is_subscriber());
create policy "repas: suppression" on public.meals for delete to authenticated using (user_id = auth.uid());
