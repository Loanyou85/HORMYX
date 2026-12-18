-- HORMYX : schéma initial (étape 2 : comptes, plan, abonnements).
-- Projet Supabase à créer en région UE. Données de santé : RLS stricte, une
-- utilisatrice ne voit que ses propres lignes ; les écritures sensibles
-- (abonnements, consentements d'achat) passent uniquement par les Edge Functions.

-- ---------------------------------------------------------------------------
-- Profil
-- ---------------------------------------------------------------------------
create table public.profiles (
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
create table public.health_consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  granted boolean not null,
  version text not null,
  created_at timestamptz not null default now()
);
create index health_consents_user_idx on public.health_consents (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Réponses au bilan (données de santé)
-- ---------------------------------------------------------------------------
create table public.onboarding_answers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  answers jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Plan calculé côté serveur
-- ---------------------------------------------------------------------------
create table public.plans (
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
create table public.customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique
);

create table public.subscriptions (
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
create index subscriptions_user_idx on public.subscriptions (user_id);

-- Preuve de l'acceptation des CGV et de la renonciation au droit de rétractation.
-- Le paiement a lieu avant la création du compte : user_id est renseigné après paiement.
create table public.checkout_consents (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete cascade,
  cgv_version text not null,
  renonciation_retractation boolean not null check (renonciation_retractation),
  stripe_session_id text unique,
  created_at timestamptz not null default now()
);

-- Connexion automatique après paiement : un lien de connexion par session Checkout, une seule fois.
create table public.checkout_claims (
  stripe_session_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  claimed_at timestamptz not null default now()
);

-- Idempotence des webhooks Stripe
create table public.stripe_events (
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
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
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
create policy "profil: lecture" on public.profiles for select to authenticated using (id = auth.uid());
create policy "profil: modification" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Consentements santé : lecture des siens, ajout pour soi (retrait possible depuis le profil)
create policy "consentement: lecture" on public.health_consents for select to authenticated using (user_id = auth.uid());
create policy "consentement: ajout" on public.health_consents for insert to authenticated with check (user_id = auth.uid());

-- Réponses et plan : lecture des siens. Écriture via l'Edge Function save-plan (calcul serveur).
create policy "reponses: lecture" on public.onboarding_answers for select to authenticated using (user_id = auth.uid());
create policy "plan: lecture" on public.plans for select to authenticated using (user_id = auth.uid());

-- Abonnement : lecture du sien uniquement. Écriture réservée au webhook (service_role).
create policy "abonnement: lecture" on public.subscriptions for select to authenticated using (user_id = auth.uid());

-- customers, checkout_consents, checkout_claims, stripe_events : aucune policy => inaccessibles depuis le navigateur.

-- Les colonnes sensibles du profil ne sont pas modifiables côté client
revoke update on public.profiles from authenticated;
grant update (prenom, age, rappels_actives, rappel_heure, theme) on public.profiles to authenticated;
