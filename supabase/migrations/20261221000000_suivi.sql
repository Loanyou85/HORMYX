-- HORMYX étape 5 : bilan hebdomadaire (tour de taille, poids facultatif, test de force).
-- Une ligne par semaine (lundi). Lecture : ses lignes. Écriture : ses lignes ET abonnement actif.

create table public.weekly_checks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  tour_taille_cm numeric(4, 1) not null check (tour_taille_cm between 40 and 200),
  poids_kg numeric(4, 1) check (poids_kg between 30 and 250),
  force_reps smallint check (force_reps between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);
create trigger weekly_checks_touch before update on public.weekly_checks for each row execute function public.touch_updated_at();

alter table public.weekly_checks enable row level security;
create policy "bilan hebdo: lecture" on public.weekly_checks for select to authenticated using (user_id = auth.uid());
create policy "bilan hebdo: ajout" on public.weekly_checks for insert to authenticated
  with check (user_id = auth.uid() and public.is_subscriber());
create policy "bilan hebdo: modification" on public.weekly_checks for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_subscriber());
