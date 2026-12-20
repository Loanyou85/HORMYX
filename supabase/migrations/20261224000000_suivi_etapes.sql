-- ---------------------------------------------------------------------------
-- Suivi du tunnel, étape par étape (aucune donnée personnelle ni de santé)
-- - onboarding_step_<id> : une étape du bilan franchie (on sait où les gens abandonnent) ;
-- - landing_view_inapp : visite depuis le navigateur intégré d'Instagram / Facebook.
-- Seul le NOM de l'événement est compté, par jour. Remplace la fonction existante,
-- sans toucher aux données déjà enregistrées.
-- ---------------------------------------------------------------------------
create or replace function public.bump_funnel(p_event text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_event not in ('landing_view', 'landing_view_inapp', 'onboarding_start', 'onboarding_complete', 'plan_view', 'paywall_view',
                     'checkout_start', 'purchase', 'subscription_cancelled', 'subscription_paused')
     and p_event !~ '^onboarding_step_[a-z_]{1,30}$' then
    return;
  end if;
  insert into public.funnel_counts as f (day, event, count)
  values ((now() at time zone 'Europe/Paris')::date, p_event, 1)
  on conflict (day, event) do update set count = f.count + 1;
end;
$$;
revoke all on function public.bump_funnel(text) from public;
grant execute on function public.bump_funnel(text) to anon, authenticated, service_role;
