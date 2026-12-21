-- =====================================================================
-- Réparation du tunnel : mesure fine (étape par étape, source, variante d'offre)
-- et relance par email des personnes qui ont laissé leur adresse.
-- Ne modifie ni ne supprime aucune donnée existante : uniquement des ajouts.
-- =====================================================================

-- ---------------------------------------------------------------------------
-- 1. Événements anonymes du tunnel
--    session_id : identifiant aléatoire tiré par le navigateur (aucun lien avec
--    un compte, un email ou un cookie publicitaire). Aucune réponse au bilan,
--    aucune donnée de santé : seulement le nom de l'étape franchie.
-- ---------------------------------------------------------------------------
create table public.funnel_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  session_id uuid not null,
  event text not null,
  source text,     -- utm_source
  medium text,     -- utm_medium
  campaign text,   -- utm_campaign
  content text,    -- utm_content
  referrer text,   -- domaine du site d'origine uniquement
  in_app text,     -- navigateur intégré : instagram, facebook, tiktok
  variant text     -- offre présentée : A, B
);
-- Une seule fois par session et par étape (un rechargement ne compte pas double).
create unique index funnel_events_once on public.funnel_events (session_id, event);
create index funnel_events_created on public.funnel_events (created_at);
alter table public.funnel_events enable row level security;
-- Aucune politique : lecture et écriture uniquement par les fonctions ci-dessous.

create or replace function public.log_event(
  p_session uuid,
  p_event text,
  p_source text default null,
  p_medium text default null,
  p_campaign text default null,
  p_content text default null,
  p_referrer text default null,
  p_in_app text default null,
  p_variant text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_session is null then
    return;
  end if;
  if p_event !~ '^bilan_step_[0-9]{1,2}$'
     and p_event not in ('landing_view', 'onboarding_start', 'onboarding_complete', 'plan_view', 'paywall_view',
                         'lead_saved', 'checkout_start', 'purchase') then
    return;
  end if;
  insert into public.funnel_events (session_id, event, source, medium, campaign, content, referrer, in_app, variant)
  values (
    p_session,
    p_event,
    left(nullif(trim(p_source), ''), 80),
    left(nullif(trim(p_medium), ''), 80),
    left(nullif(trim(p_campaign), ''), 120),
    left(nullif(trim(p_content), ''), 120),
    left(nullif(trim(p_referrer), ''), 120),
    case when p_in_app in ('instagram', 'facebook', 'tiktok') then p_in_app end,
    case when p_variant in ('A', 'B') then p_variant end
  )
  on conflict (session_id, event) do nothing;
end;
$$;
revoke all on function public.log_event(uuid, text, text, text, text, text, text, text, text) from public;
grant execute on function public.log_event(uuid, text, text, text, text, text, text, text, text) to anon, authenticated, service_role;

-- Page admin : sessions distinctes par étape, par source et par variante.
create or replace function public.admin_funnel(p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  since timestamptz := date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'
                       - make_interval(days => greatest(1, least(p_days, 365)) - 1);
  result jsonb;
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Accès réservé' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'depuis', since,
    'lignes', coalesce((
      select jsonb_agg(jsonb_build_object('event', event, 'source', src, 'in_app', in_app, 'variant', variant, 'n', n))
      from (
        select event,
               coalesce(source, referrer, 'direct') as src,
               coalesce(in_app, '') as in_app,
               coalesce(variant, '') as variant,
               count(distinct session_id)::int as n
        from public.funnel_events
        where created_at >= since
        group by 1, 2, 3, 4
      ) t), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_funnel(int) from public;
grant execute on function public.admin_funnel(int) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Emails laissés à la fin du bilan, avec accord explicite pour être relancée
-- ---------------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  session_id uuid,
  consent_at timestamptz not null,        -- case « J'accepte de recevoir des emails » cochée
  created_at timestamptz not null default now(),
  relance_sent_at timestamptz,
  converted_at timestamptz,               -- a payé ensuite : plus de relance
  unsubscribed_at timestamptz,
  token uuid not null default gen_random_uuid() -- lien de désabonnement
);
create unique index leads_email on public.leads (lower(email));
create index leads_relance on public.leads (created_at) where relance_sent_at is null and unsubscribed_at is null and converted_at is null;
alter table public.leads enable row level security;
-- Aucune politique : personne ne peut lire la liste depuis le navigateur.

create or replace function public.save_lead(p_email text, p_session uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e text := lower(trim(p_email));
begin
  if e is null or length(e) > 254 or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Adresse email invalide' using errcode = '22023';
  end if;
  insert into public.leads (email, session_id, consent_at)
  values (e, p_session, now())
  on conflict ((lower(email))) do update
    set consent_at = now(),
        session_id = coalesce(excluded.session_id, public.leads.session_id),
        unsubscribed_at = null;
end;
$$;
revoke all on function public.save_lead(text, uuid) from public;
grant execute on function public.save_lead(text, uuid) to anon, authenticated, service_role;

create or replace function public.lead_unsubscribe(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.leads set unsubscribed_at = coalesce(unsubscribed_at, now()) where token = p_token;
  return found;
end;
$$;
revoke all on function public.lead_unsubscribe(uuid) from public;
grant execute on function public.lead_unsubscribe(uuid) to anon, authenticated, service_role;
