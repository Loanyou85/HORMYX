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
end $$;
select 'RLS OK' as resultat;
