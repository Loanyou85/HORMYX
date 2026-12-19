-- HORMYX étape 7 : rappels, emails d'accompagnement, pause, mesure d'audience anonyme, page admin.

-- ---------------------------------------------------------------------------
-- Préférences : emails d'accompagnement (J+1, J+3, J+7, relance, bilan du dimanche)
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists emails_accompagnement boolean not null default true;
grant update (prenom, age, rappels_actives, rappel_heure, theme, emails_accompagnement) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Notifications web push : un abonnement par navigateur / téléphone
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 40 and 200),
  auth text not null check (char_length(auth) between 10 and 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "push: lecture" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy "push: ajout" on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy "push: modification" on public.push_subscriptions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "push: suppression" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Journal des envois (rappels et emails) : jamais deux fois le même message
-- ---------------------------------------------------------------------------
create table public.message_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  ref date not null,
  channel text not null check (channel in ('push', 'email')),
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);
alter table public.message_log enable row level security;
-- Aucune policy : table réservée au serveur.

-- ---------------------------------------------------------------------------
-- Mesure d'audience anonyme : de simples compteurs par jour, sans cookie ni identifiant
-- ---------------------------------------------------------------------------
create table public.funnel_counts (
  day date not null,
  event text not null,
  count integer not null default 0,
  primary key (day, event)
);
alter table public.funnel_counts enable row level security;

create or replace function public.bump_funnel(p_event text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_event not in ('landing_view', 'onboarding_start', 'onboarding_complete', 'plan_view', 'paywall_view',
                     'checkout_start', 'purchase', 'subscription_cancelled', 'subscription_paused') then
    return;
  end if;
  insert into public.funnel_counts as f (day, event, count)
  values ((now() at time zone 'Europe/Paris')::date, p_event, 1)
  on conflict (day, event) do update set count = f.count + 1;
end;
$$;
revoke all on function public.bump_funnel(text) from public;
grant execute on function public.bump_funnel(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Page admin : la liste des administratrices se remplit à la main (voir la doc)
-- ---------------------------------------------------------------------------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
create policy "admin: lecture" on public.admins for select to authenticated using (user_id = auth.uid());

create or replace function public.admin_stats(p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  since date := (now() at time zone 'Europe/Paris')::date - greatest(1, least(p_days, 365)) + 1;
  result jsonb;
begin
  if not exists (select 1 from public.admins where user_id = auth.uid()) then
    raise exception 'Accès réservé' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'depuis', since,
    'entonnoir', coalesce((
      select jsonb_object_agg(event, total) from (
        select event, sum(count)::int as total from public.funnel_counts where day >= since group by event
      ) e), '{}'::jsonb),
    'par_jour', coalesce((
      select jsonb_agg(jsonb_build_object('jour', day, 'visites', visites, 'achats', achats) order by day) from (
        select day,
               sum(count) filter (where event = 'landing_view')::int as visites,
               sum(count) filter (where event = 'purchase')::int as achats
        from public.funnel_counts where day >= since group by day
      ) d), '[]'::jsonb),
    'abonnees_actives', (select count(distinct user_id) from public.subscriptions where status in ('active', 'trialing') and not paused),
    'en_essai', (select count(distinct user_id) from public.subscriptions where status = 'trialing' and not paused),
    'en_pause', (select count(distinct user_id) from public.subscriptions where paused and status not in ('canceled', 'incomplete_expired')),
    'resiliation_programmee', (select count(*) from public.subscriptions where cancel_at_period_end and status in ('active', 'trialing')),
    'resiliees_periode', (select count(*) from public.subscriptions where canceled_at >= since),
    'nouvelles_periode', (select count(*) from public.subscriptions where created_at >= since),
    'comptes', (select count(*) from public.profiles)
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_stats(int) from public;
grant execute on function public.admin_stats(int) to authenticated;
