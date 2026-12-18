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

-- Suppression du compte : tout part en cascade
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from public.onboarding_answers where user_id = '11111111-1111-1111-1111-111111111111') = 0;
  assert (select count(*) from public.subscriptions where user_id = '11111111-1111-1111-1111-111111111111') = 0;
end $$;
select 'RLS OK' as resultat;
