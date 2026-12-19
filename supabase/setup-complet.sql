-- =====================================================================
-- HORMYX : installation complète de la base (fichier généré, ne pas modifier).
-- Copiez TOUT ce fichier dans Supabase → SQL Editor → New query → Run.
-- Vous pouvez le relancer sans risque : ce qui existe déjà est conservé.
-- Source : 20261218000000_init.sql, 20261219000000_app_quotidien.sql, 20261220000000_scan.sql, 20261221000000_suivi.sql, 20261222000000_coach.sql
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 20261218000000_init.sql
-- ---------------------------------------------------------------------
-- HORMYX : schéma initial (étape 2 : comptes, plan, abonnements).
-- Projet Supabase à créer en région UE. Données de santé : RLS stricte, une
-- utilisatrice ne voit que ses propres lignes ; les écritures sensibles
-- (abonnements, consentements d'achat) passent uniquement par les Edge Functions.

-- ---------------------------------------------------------------------------
-- Profil
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  prenom text not null default '' check (char_length(prenom) <= 30),
  age smallint check (age between 18 and 100),
  rappels_actives boolean not null default false,
  rappel_heure time not null default '18:30',
  theme text not null default 'clair' check (theme in ('clair', 'sombre', 'systeme')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Consentement données de santé (historisé : chaque accord / retrait est une ligne)
-- ---------------------------------------------------------------------------
create table if not exists public.health_consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  granted boolean not null,
  version text not null,
  created_at timestamptz not null default now()
);
create index if not exists health_consents_user_idx on public.health_consents (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Réponses au bilan (données de santé)
-- ---------------------------------------------------------------------------
create table if not exists public.onboarding_answers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  answers jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Plan calculé côté serveur
-- ---------------------------------------------------------------------------
create table if not exists public.plans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  profil text not null check (profil in ('sommeil', 'soirees', 'muscle', 'reequilibrage')),
  proteines_jour smallint not null,
  proteines_repas smallint not null,
  facteur_proteines numeric(3, 2) not null,
  niveau text not null check (niveau in ('debutante', 'intermediaire')),
  seances_semaine smallint not null check (seances_semaine between 1 and 7),
  duree_seance smallint not null check (duree_seance in (10, 15, 20)),
  priorites jsonb not null,
  ajustements jsonb not null default '{}'::jsonb,
  computed_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Stripe
-- ---------------------------------------------------------------------------
create table if not exists public.customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique
);

create table if not exists public.subscriptions (
  id text primary key, -- id d'abonnement Stripe (sub_…)
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_customer_id text not null,
  status text not null, -- active, trialing, past_due, canceled, unpaid, incomplete, incomplete_expired, paused
  price_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  paused boolean not null default false,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscriptions_user_idx on public.subscriptions (user_id);

-- Preuve de l'acceptation des CGV et de la renonciation au droit de rétractation.
-- Le paiement a lieu avant la création du compte : user_id est renseigné après paiement.
create table if not exists public.checkout_consents (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete cascade,
  cgv_version text not null,
  renonciation_retractation boolean not null check (renonciation_retractation),
  stripe_session_id text unique,
  created_at timestamptz not null default now()
);

-- Connexion automatique après paiement : un lien de connexion par session Checkout, une seule fois.
create table if not exists public.checkout_claims (
  stripe_session_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  claimed_at timestamptz not null default now()
);

-- Idempotence des webhooks Stripe
create table if not exists public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Accès : une abonnée a un abonnement active ou trialing
-- ---------------------------------------------------------------------------
create or replace function public.is_subscriber(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid
      and s.status in ('active', 'trialing')
      and not s.paused
  );
$$;
revoke all on function public.is_subscriber(uuid) from public;
grant execute on function public.is_subscriber(uuid) to authenticated, service_role;

-- updated_at automatique
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
drop trigger if exists subscriptions_touch on public.subscriptions;
create trigger subscriptions_touch before update on public.subscriptions for each row execute function public.touch_updated_at();

-- Profil créé automatiquement à l'inscription
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.health_consents enable row level security;
alter table public.onboarding_answers enable row level security;
alter table public.plans enable row level security;
alter table public.customers enable row level security;
alter table public.subscriptions enable row level security;
alter table public.checkout_consents enable row level security;
alter table public.stripe_events enable row level security;
alter table public.checkout_claims enable row level security;

-- Profil : lecture et modification de son propre profil
drop policy if exists "profil: lecture" on public.profiles;
create policy "profil: lecture" on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists "profil: modification" on public.profiles;
create policy "profil: modification" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Consentements santé : lecture des siens, ajout pour soi (retrait possible depuis le profil)
drop policy if exists "consentement: lecture" on public.health_consents;
create policy "consentement: lecture" on public.health_consents for select to authenticated using (user_id = auth.uid());
drop policy if exists "consentement: ajout" on public.health_consents;
create policy "consentement: ajout" on public.health_consents for insert to authenticated with check (user_id = auth.uid());

-- Réponses et plan : lecture des siens. Écriture via l'Edge Function save-plan (calcul serveur).
drop policy if exists "reponses: lecture" on public.onboarding_answers;
create policy "reponses: lecture" on public.onboarding_answers for select to authenticated using (user_id = auth.uid());
drop policy if exists "plan: lecture" on public.plans;
create policy "plan: lecture" on public.plans for select to authenticated using (user_id = auth.uid());

-- Abonnement : lecture du sien uniquement. Écriture réservée au webhook (service_role).
drop policy if exists "abonnement: lecture" on public.subscriptions;
create policy "abonnement: lecture" on public.subscriptions for select to authenticated using (user_id = auth.uid());

-- customers, checkout_consents, checkout_claims, stripe_events : aucune policy => inaccessibles depuis le navigateur.

-- Les colonnes sensibles du profil ne sont pas modifiables côté client
revoke update on public.profiles from authenticated;
grant update (prenom, age, rappels_actives, rappel_heure, theme) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 20261219000000_app_quotidien.sql
-- ---------------------------------------------------------------------
-- HORMYX étape 3 : séances, check-in quotidien, repas (protéines du jour).
-- Lecture : ses propres lignes. Écriture : ses propres lignes ET abonnement actif.

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  done_on date not null,
  type text not null check (type in ('bas', 'haut', 'complet', 'doux')),
  niveau smallint not null check (niveau between 1 and 6),
  duree_min smallint not null check (duree_min in (10, 15, 20)),
  created_at timestamptz not null default now()
);
create index if not exists workouts_user_day_idx on public.workouts (user_id, done_on);

create table if not exists public.checkins (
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
drop trigger if exists checkins_touch on public.checkins;
create trigger checkins_touch before update on public.checkins for each row execute function public.touch_updated_at();

create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on date not null,
  label text not null default '' check (char_length(label) <= 80),
  proteines_g smallint not null check (proteines_g between 0 and 200),
  legumes text check (legumes in ('oui', 'peu', 'non')),
  source text not null default 'manuel' check (source in ('manuel', 'scan')),
  created_at timestamptz not null default now()
);
create index if not exists meals_user_day_idx on public.meals (user_id, eaten_on);

alter table public.workouts enable row level security;
alter table public.checkins enable row level security;
alter table public.meals enable row level security;

drop policy if exists "seances: lecture" on public.workouts;
create policy "seances: lecture" on public.workouts for select to authenticated using (user_id = auth.uid());
drop policy if exists "seances: ajout" on public.workouts;
create policy "seances: ajout" on public.workouts for insert to authenticated
  with check (user_id = auth.uid() and public.is_subscriber());

drop policy if exists "checkin: lecture" on public.checkins;
create policy "checkin: lecture" on public.checkins for select to authenticated using (user_id = auth.uid());
drop policy if exists "checkin: ajout" on public.checkins;
create policy "checkin: ajout" on public.checkins for insert to authenticated
  with check (user_id = auth.uid() and public.is_subscriber());
drop policy if exists "checkin: modification" on public.checkins;
create policy "checkin: modification" on public.checkins for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_subscriber());

drop policy if exists "repas: lecture" on public.meals;
create policy "repas: lecture" on public.meals for select to authenticated using (user_id = auth.uid());
drop policy if exists "repas: ajout" on public.meals;
create policy "repas: ajout" on public.meals for insert to authenticated
  with check (user_id = auth.uid() and public.is_subscriber());
drop policy if exists "repas: suppression" on public.meals;
create policy "repas: suppression" on public.meals for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 20261220000000_scan.sql
-- ---------------------------------------------------------------------
-- Étape 4 : limite d'usage du scan d'assiette (aucune photo n'est conservée).
create table if not exists public.scan_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count smallint not null default 0,
  primary key (user_id, day)
);
alter table public.scan_usage enable row level security;
-- Aucune policy : table réservée au serveur.

-- Réserve un scan pour la journée. Renvoie false si la limite est atteinte.
create or replace function public.consume_scan(p_user uuid, p_day date, p_limit int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  insert into public.scan_usage as s (user_id, day, count)
  values (p_user, p_day, 1)
  on conflict (user_id, day) do update set count = s.count + 1
    where s.count < p_limit
  returning s.count into n;
  return n is not null;
end;
$$;
revoke all on function public.consume_scan(uuid, date, int) from public, anon, authenticated;
grant execute on function public.consume_scan(uuid, date, int) to service_role;

-- ---------------------------------------------------------------------
-- 20261221000000_suivi.sql
-- ---------------------------------------------------------------------
-- HORMYX étape 5 : bilan hebdomadaire (tour de taille, poids facultatif, test de force).
-- Une ligne par semaine (lundi). Lecture : ses lignes. Écriture : ses lignes ET abonnement actif.

create table if not exists public.weekly_checks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  tour_taille_cm numeric(4, 1) not null check (tour_taille_cm between 40 and 200),
  poids_kg numeric(4, 1) check (poids_kg between 30 and 250),
  force_reps smallint check (force_reps between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);
drop trigger if exists weekly_checks_touch on public.weekly_checks;
create trigger weekly_checks_touch before update on public.weekly_checks for each row execute function public.touch_updated_at();

alter table public.weekly_checks enable row level security;
drop policy if exists "bilan hebdo: lecture" on public.weekly_checks;
create policy "bilan hebdo: lecture" on public.weekly_checks for select to authenticated using (user_id = auth.uid());
drop policy if exists "bilan hebdo: ajout" on public.weekly_checks;
create policy "bilan hebdo: ajout" on public.weekly_checks for insert to authenticated
  with check (user_id = auth.uid() and public.is_subscriber());
drop policy if exists "bilan hebdo: modification" on public.weekly_checks;
create policy "bilan hebdo: modification" on public.weekly_checks for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_subscriber());

-- ---------------------------------------------------------------------
-- 20261222000000_coach.sql
-- ---------------------------------------------------------------------
-- HORMYX étape 6 : limite d'usage du coach IA.
-- Les conversations ne sont PAS stockées sur le serveur (elles restent sur le téléphone).
create table if not exists public.coach_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count smallint not null default 0,
  primary key (user_id, day)
);
alter table public.coach_usage enable row level security;
-- Aucune policy : table réservée au serveur.

-- Réserve un message pour la journée. Renvoie le nombre restant, ou -1 si la limite est atteinte.
create or replace function public.consume_coach(p_user uuid, p_day date, p_limit int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  insert into public.coach_usage as c (user_id, day, count)
  values (p_user, p_day, 1)
  on conflict (user_id, day) do update set count = c.count + 1
    where c.count < p_limit
  returning c.count into n;
  if n is null then
    return -1;
  end if;
  return p_limit - n;
end;
$$;
revoke all on function public.consume_coach(uuid, date, int) from public, anon, authenticated;
grant execute on function public.consume_coach(uuid, date, int) to service_role;

commit;

-- Vérification : doit afficher « OK »
select case when to_regclass('public.profiles') is not null
  and to_regclass('public.health_consents') is not null
  and to_regclass('public.onboarding_answers') is not null
  and to_regclass('public.plans') is not null
  and to_regclass('public.customers') is not null
  and to_regclass('public.subscriptions') is not null
  and to_regclass('public.checkout_consents') is not null
  and to_regclass('public.checkout_claims') is not null
  and to_regclass('public.stripe_events') is not null
  and to_regclass('public.workouts') is not null
  and to_regclass('public.checkins') is not null
  and to_regclass('public.meals') is not null
  and to_regclass('public.scan_usage') is not null
  and to_regclass('public.weekly_checks') is not null
  and to_regclass('public.coach_usage') is not null
  and to_regprocedure('public.touch_updated_at()') is not null
  and to_regprocedure('public.is_subscriber(uuid)') is not null
  and to_regprocedure('public.consume_scan(uuid,date,integer)') is not null
  and to_regprocedure('public.consume_coach(uuid,date,integer)') is not null
  then 'OK : base HORMYX prête (15 tables)'
  else 'INCOMPLET : relancez tout le fichier'
end as resultat;
