-- Vérifie l'isolation des données entre deux utilisatrices et l'accès abonnée.
\set ON_ERROR_STOP on
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.fr'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.fr');

-- Le trigger a créé les profils
do $$ begin assert (select count(*) from public.profiles) = 2, 'profils non créés'; end $$;

-- Données de départ (service_role / superuser)
insert into public.onboarding_answers values ('11111111-1111-1111-1111-111111111111', '{"prenom":"A"}');
insert into public.onboarding_answers values ('22222222-2222-2222-2222-222222222222', '{"prenom":"B"}');
insert into public.subscriptions (id, user_id, stripe_customer_id, status) values
  ('sub_a', '11111111-1111-1111-1111-111111111111', 'cus_a', 'active'),
  ('sub_b', '22222222-2222-2222-2222-222222222222', 'cus_b', 'canceled');

-- En tant qu'utilisatrice A
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from public.onboarding_answers) = 1, 'A voit les réponses de B';
  assert (select count(*) from public.subscriptions) = 1, 'A voit l''abonnement de B';
  assert (select count(*) from public.profiles) = 1, 'A voit le profil de B';
  assert public.is_subscriber(), 'A devrait être abonnée';
  assert not public.is_subscriber('22222222-2222-2222-2222-222222222222'), 'B ne devrait pas être abonnée';
end $$;

-- A peut modifier son prénom, mais pas celui de B
update public.profiles set prenom = 'Alice';
do $$ begin assert (select prenom from public.profiles) = 'Alice', 'mise à jour du prénom refusée'; end $$;

-- A ne peut pas s'attribuer un abonnement
do $$ begin
  begin
    insert into public.subscriptions (id, user_id, stripe_customer_id, status)
    values ('sub_fake', '11111111-1111-1111-1111-111111111111', 'cus_x', 'active');
    raise exception 'insertion d''abonnement autorisée';
  exception when insufficient_privilege then null;
  end;
end $$;

-- A ne peut pas écrire son plan directement (calcul serveur obligatoire)
do $$ begin
  begin
    insert into public.plans (user_id, profil, proteines_jour, proteines_repas, facteur_proteines, niveau, seances_semaine, duree_seance, priorites)
    values ('11111111-1111-1111-1111-111111111111', 'muscle', 999, 333, 1.2, 'debutante', 3, 15, '[]');
    raise exception 'écriture directe du plan autorisée';
  exception when insufficient_privilege then null;
  end;
end $$;

-- A ne lit pas les tables internes
do $$ begin
  assert (select count(*) from public.customers) = 0;
  assert (select count(*) from public.stripe_events) = 0;
end $$;

-- En tant qu'utilisatrice B
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select prenom from public.profiles) = '', 'B voit un prénom modifié par A';
  assert not public.is_subscriber(), 'B (canceled) ne devrait pas avoir accès';
end $$;
reset role;

-- Étape 3 : séances, check-ins, repas
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.workouts (done_on, type, niveau, duree_min) values ('2027-01-04', 'bas', 1, 15);
insert into public.checkins (day, energie, sommeil, bouffees, humeur, fringales, declencheurs)
  values ('2027-01-04', 3, 2, 4, 3, 2, array['cafe_apres_14h', 'stress']);
update public.checkins set energie = 4 where day = '2027-01-04';
insert into public.meals (eaten_on, label, proteines_g, legumes) values ('2027-01-04', 'Omelette', 18, 'peu');
do $$ begin
  assert (select count(*) from public.workouts) = 1, 'séance non enregistrée';
  assert (select energie from public.checkins) = 4, 'check-in non modifié';
  assert (select user_id from public.meals) = '11111111-1111-1111-1111-111111111111', 'user_id par défaut absent';
end $$;
-- Déclencheur inconnu refusé
do $$ begin
  begin
    insert into public.checkins (day, energie, sommeil, bouffees, humeur, fringales, declencheurs)
    values ('2027-01-05', 3, 3, 3, 3, 3, array['inconnu']);
    raise exception 'déclencheur inconnu accepté';
  exception when check_violation then null;
  end;
end $$;

-- B (abonnement résilié) ne peut pas écrire, ni lire les données de A
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  assert (select count(*) from public.workouts) = 0, 'B voit les séances de A';
  assert (select count(*) from public.checkins) = 0, 'B voit les check-ins de A';
  begin
    insert into public.workouts (done_on, type, niveau, duree_min) values ('2027-01-04', 'bas', 1, 15);
    raise exception 'écriture sans abonnement autorisée';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Étape 5 : bilan hebdomadaire
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.weekly_checks (week, tour_taille_cm, poids_kg, force_reps) values ('2027-01-04', 92.5, 74, 11);
insert into public.weekly_checks (week, tour_taille_cm) values ('2027-01-04', 91)
  on conflict (user_id, week) do update set tour_taille_cm = excluded.tour_taille_cm;
do $$ begin
  assert (select tour_taille_cm from public.weekly_checks where week = '2027-01-04') = 91, 'mise à jour du bilan hebdo impossible';
  begin
    insert into public.weekly_checks (week, tour_taille_cm) values ('2027-01-05', 90);
    raise exception 'semaine hors lundi acceptée';
  exception when check_violation then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.weekly_checks) = 0, 'bilan hebdo visible par une autre utilisatrice';
end $$;
reset role;

-- Étape 4 : quota de scans (réservé au serveur)
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$ begin
  begin
    perform public.consume_scan('11111111-1111-1111-1111-111111111111', '2027-01-04', 15);
    raise exception 'consume_scan appelable depuis le navigateur';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role service_role;
do $$
declare i int; ok boolean;
begin
  for i in 1..3 loop
    ok := public.consume_scan('11111111-1111-1111-1111-111111111111', '2027-01-04', 3);
    assert ok, 'scan refusé sous la limite';
  end loop;
  assert not public.consume_scan('11111111-1111-1111-1111-111111111111', '2027-01-04', 3), 'limite de scans dépassée';
  assert public.consume_scan('11111111-1111-1111-1111-111111111111', '2027-01-05', 3), 'le compteur ne repart pas le lendemain';
  assert (select count from public.scan_usage where day = '2027-01-04') = 3;
end $$;
reset role;
set role authenticated;
do $$ begin
  assert (select count(*) from public.scan_usage) = 0, 'scan_usage visible depuis le navigateur';
end $$;
reset role;

-- Étape 6 : quota du coach (réservé au serveur)
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$ begin
  begin
    perform public.consume_coach('11111111-1111-1111-1111-111111111111', '2027-01-04', 30);
    raise exception 'consume_coach appelable depuis le navigateur';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role service_role;
do $$ begin
  assert public.consume_coach('11111111-1111-1111-1111-111111111111', '2027-01-04', 2) = 1, 'il doit rester 1 message';
  assert public.consume_coach('11111111-1111-1111-1111-111111111111', '2027-01-04', 2) = 0, 'il doit rester 0 message';
  assert public.consume_coach('11111111-1111-1111-1111-111111111111', '2027-01-04', 2) = -1, 'limite du coach dépassée';
  assert public.consume_coach('11111111-1111-1111-1111-111111111111', '2027-01-05', 2) = 1, 'le compteur du coach ne repart pas le lendemain';
end $$;
reset role;
set role authenticated;
do $$ begin
  assert (select count(*) from public.coach_usage) = 0, 'coach_usage visible depuis le navigateur';
end $$;
reset role;

-- Étape 7 : préférences, notifications, journal des envois, audience anonyme, admin
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
update public.profiles set emails_accompagnement = false, rappels_actives = true, rappel_heure = '08:15';
insert into public.push_subscriptions (endpoint, p256dh, auth)
  values ('https://push.example/a1', repeat('B', 87), repeat('C', 22));
do $$ begin
  assert (select emails_accompagnement from public.profiles) = false, 'préférence email non modifiable';
  assert (select count(*) from public.push_subscriptions) = 1, 'abonnement push non enregistré';
  begin
    insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
      values ('https://push.example/x', '22222222-2222-2222-2222-222222222222', repeat('B', 87), repeat('C', 22));
    raise exception 'abonnement push créé pour une autre utilisatrice';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.push_subscriptions (endpoint, p256dh, auth) values ('http://non-securise', repeat('B', 87), repeat('C', 22));
    raise exception 'endpoint non https accepté';
  exception when check_violation then null;
  end;
  assert (select count(*) from public.message_log) = 0;
  begin
    perform public.admin_stats(30);
    raise exception 'admin_stats accessible sans être admin';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
set role authenticated;
do $$ begin
  assert (select count(*) from public.push_subscriptions) = 0, 'B voit les notifications de A';
end $$;
reset role;
-- Visiteuse anonyme : compteurs seulement, liste blanche d'événements
set role anon;
select public.bump_funnel('landing_view');
select public.bump_funnel('landing_view');
select public.bump_funnel('purchase');
select public.bump_funnel('nimporte_quoi');
do $$ begin
  assert (select count(*) from public.funnel_counts) = 0, 'compteurs lisibles par une visiteuse';
end $$;
reset role;
do $$ begin
  assert (select count from public.funnel_counts where event = 'landing_view') = 2, 'compteur de visites';
  assert (select count(*) from public.funnel_counts where event = 'nimporte_quoi') = 0, 'événement hors liste enregistré';
end $$;
-- Admin
insert into public.admins values ('11111111-1111-1111-1111-111111111111');
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$
declare s jsonb;
begin
  s := public.admin_stats(30);
  assert (s->'entonnoir'->>'landing_view')::int = 2, 'stats : visites';
  assert (s->'entonnoir'->>'purchase')::int = 1, 'stats : achats';
  assert (s->>'abonnees_actives')::int = 1, 'stats : abonnées actives';
  assert (s->>'comptes')::int = 2, 'stats : comptes';
end $$;
reset role;

-- Tunnel : événements anonymes et emails laissés (aucune lecture depuis le navigateur)
set role anon;
select public.log_event('aaaaaaaa-0000-0000-0000-000000000001', 'landing_view', 'facebook', 'paid', 'bilan', null, 'l.instagram.com', 'instagram', 'B');
select public.log_event('aaaaaaaa-0000-0000-0000-000000000001', 'landing_view');
select public.log_event('aaaaaaaa-0000-0000-0000-000000000001', 'bilan_step_3', 'facebook', null, null, null, null, 'instagram', 'B');
select public.log_event('aaaaaaaa-0000-0000-0000-000000000001', 'nimporte_quoi');
select public.log_event('aaaaaaaa-0000-0000-0000-000000000002', 'landing_view', null, null, null, null, null, 'pirate', 'Z');
select public.save_lead('  Claire@Exemple.fr ', 'aaaaaaaa-0000-0000-0000-000000000001');
select public.save_lead('claire@exemple.fr', null);
do $$ begin
  assert (select count(*) from public.funnel_events) = 0, 'événements lisibles par une visiteuse';
  assert (select count(*) from public.leads) = 0, 'emails lisibles par une visiteuse';
  begin
    perform public.save_lead('pas-un-email', null);
    raise exception 'email invalide accepté';
  exception when sqlstate '22023' then null;
  end;
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.funnel_events where session_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 2, 'dédoublonnage par session';
  assert (select in_app from public.funnel_events where session_id = 'aaaaaaaa-0000-0000-0000-000000000002') is null, 'navigateur hors liste';
  assert (select variant from public.funnel_events where session_id = 'aaaaaaaa-0000-0000-0000-000000000002') is null, 'variante hors liste';
  assert (select count(*) from public.leads) = 1, 'email en double';
  assert (select email from public.leads) = 'claire@exemple.fr', 'email normalisé';
  assert (select session_id from public.leads) = 'aaaaaaaa-0000-0000-0000-000000000001', 'session conservée';
end $$;
set role anon;
do $$
declare tok uuid;
begin
  assert public.lead_unsubscribe('00000000-0000-0000-0000-000000000000') = false, 'jeton inconnu accepté';
end $$;
reset role;
do $$ declare tok uuid := (select token from public.leads limit 1); begin
  set local role anon;
  assert public.lead_unsubscribe(tok) = true, 'désabonnement par jeton';
end $$;
reset role;
do $$ begin
  assert (select unsubscribed_at from public.leads) is not null, 'désabonnement enregistré';
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  begin
    perform public.admin_funnel(30);
    raise exception 'admin_funnel accessible sans être admin';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$
declare s jsonb;
begin
  s := public.admin_funnel(30);
  assert jsonb_array_length(s->'lignes') = 3, 'admin_funnel : lignes';
  assert exists (select 1 from jsonb_array_elements(s->'lignes') l where l->>'event' = 'bilan_step_3' and l->>'source' = 'facebook' and l->>'in_app' = 'instagram' and l->>'variant' = 'B'), 'admin_funnel : détail';
end $$;
reset role;

-- Suppression du compte : tout part en cascade
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from public.onboarding_answers where user_id = '11111111-1111-1111-1111-111111111111') = 0;
  assert (select count(*) from public.subscriptions where user_id = '11111111-1111-1111-1111-111111111111') = 0;
  assert (select count(*) from public.workouts) = 0;
  assert (select count(*) from public.checkins) = 0;
  assert (select count(*) from public.meals) = 0;
  assert (select count(*) from public.scan_usage) = 0;
  assert (select count(*) from public.weekly_checks) = 0;
  assert (select count(*) from public.coach_usage) = 0;
  assert (select count(*) from public.push_subscriptions) = 0;
  assert (select count(*) from public.admins) = 0;
end $$;
select 'RLS OK' as resultat;
