# Mise en ligne : Vercel + Supabase + Stripe (configuration manuelle)

Tout se fait depuis les tableaux de bord, **sans ligne de commande**. Comptez environ 1 heure.
Restez en **mode test Stripe** jusqu'à la fin : aucun vrai prélèvement.

Tant que les variables ne sont pas en place, le site tourne en **mode aperçu** (paiement simulé).

## Le tunnel de vente

```
Landing → Bilan (24 écrans) → « Votre plan est prêt » (verdict verrouillé)
→ Stripe Checkout (email + carte / Apple Pay / Google Pay)
→ /merci : compte créé avec l'email du paiement, connexion automatique
→ Révélation du plan → Espace abonnée
```

---

## Récapitulatif : toutes les variables, et où les mettre

> ⚠️ **Règle d'or** : tout ce qui commence par `VITE_` est **visible publiquement** dans le site.
> Ne mettez **jamais** `sk_…`, `rk_…`, `whsec_…` ni la clé secrète / `service_role` de Supabase dans Vercel.
> Elles vont **uniquement** dans les Secrets des Edge Functions Supabase.

### A. Dans Vercel : Settings → Environment Variables (cochez Production, Preview et Development)

| Variable | Obligatoire | Valeur exacte | Où la trouver |
|---|---|---|---|
| `VITE_SUPABASE_URL` | **oui** | `https://abcdefgh.supabase.co` (sans `/` à la fin) | Supabase → Project Settings → Data API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | **oui** | la clé **publique** : `sb_publishable_…` (ou l'ancienne clé `anon`, qui commence par `eyJ…`) | Supabase → Project Settings → API Keys |
| `VITE_AUTH_PROVIDERS` | non | `google`, `apple` ou `google,apple`, **seulement** après les avoir activés dans Supabase → Authentication → Providers | à choisir |
| `VITE_TRIAL_DAYS` | non | `0` (pas d'essai). Mettre la **même** valeur que `STRIPE_TRIAL_DAYS` | à choisir |
| `VITE_POSTHOG_KEY` | non | `phc_…` | PostHog (région **EU**) → Project Settings → Project API Key |
| `VITE_POSTHOG_HOST` | non | `https://eu.i.posthog.com` | à laisser tel quel |
| `VITE_META_PIXEL_ID` | non | uniquement des chiffres, ex. `123456789012345` | Meta Events Manager → votre pixel |
| `VITE_TIKTOK_PIXEL_ID` | non | ex. `C1A2B3C4D5E6F7G8H9I0` | TikTok Ads Manager → Events → votre pixel |
| `VITE_VAPID_PUBLIC_KEY` | pour les notifications | la **clé publique** VAPID (environ 87 caractères) | générée sur la page `/admin` du site (étape 7). Sans elle, les rappels partent par email |

Sans les deux variables obligatoires, le site tourne en **mode aperçu** (paiement simulé).
Les analytics ne se chargent qu'après accord dans le bandeau cookies ; s'ils sont vides, rien n'est chargé.

### B. Dans Supabase : Edge Functions → Secrets (ou Project Settings → Edge Functions)

| Variable | Obligatoire | Valeur exacte | Où la trouver |
|---|---|---|---|
| `STRIPE_SECRET_KEY` | **oui** | `sk_test_…` pendant les tests, puis `sk_live_…` | Stripe → Développeurs → Clés API → Clé secrète |
| `STRIPE_PRICE_ID` | **oui** | `price_…` (le prix 12,99 € mensuel, **pas** l'id produit `prod_…`) | Stripe → Catalogue de produits → HORMYX → section Tarifs → ⋯ → Copier l'ID |
| `STRIPE_WEBHOOK_SECRET` | **oui** | `whsec_…` | Stripe → Développeurs → Webhooks → votre destination → Secret de signature → Afficher |
| `SITE_URL` | **oui** | l'adresse du site **sans `/` à la fin**, ex. `https://hormyx.vercel.app` puis `https://hormyx.fr` | Vercel → votre projet → Domains |
| `ALLOWED_ORIGINS` | conseillé | toutes les adresses d'où le site est ouvert, séparées par des virgules, sans espace ni `/` final : `https://hormyx.fr,https://www.hormyx.fr,https://hormyx.vercel.app` | Vercel → Domains. Si absente : seule `SITE_URL` est autorisée |
| `STRIPE_TRIAL_DAYS` | non | `0` (défaut). Ex. `3` pour 3 jours d'essai, **identique** à `VITE_TRIAL_DAYS` | à choisir |
| `STRIPE_ALLOW_PROMO` | non | `false` (défaut) ou `true` pour afficher le champ « code promo » dans Stripe | à choisir |
| `CGV_VERSION` | non | `2026-12` (défaut). Changez-la quand vous modifiez les CGV : la version acceptée est enregistrée à chaque paiement | à choisir |
| `HEALTH_CONSENT_VERSION` | non | `2026-12` (défaut). Même principe pour le consentement données de santé | à choisir |
| `ANTHROPIC_API_KEY` | pour le scan et le coach | `sk-ant-api…` | [platform.claude.com](https://platform.claude.com) → Settings → API Keys → Create Key. Sans elle, le scan propose la saisie à la main et le coach affiche « pas encore activé » |
| `RESEND_API_KEY` | pour les emails (étape 7) | `re_…` | Resend → API Keys → Create API Key (permission **Sending access**, domaine hormyx.io). Ce n'est **pas** le mot de passe SMTP déjà mis dans Supabase Auth : créez une clé à part |
| `EMAIL_FROM` | non | `HORMYX <bonjour@hormyx.io>` (défaut) | adresse d'un domaine vérifié dans Resend |
| `JOBS_SECRET` | pour les rappels et emails | une longue suite de lettres et chiffres, **la même** que celle du coffre Supabase (étape 7) | générée par le SQL de l'étape 7 |
| `VAPID_PUBLIC_KEY` | pour les notifications | la même clé publique que `VITE_VAPID_PUBLIC_KEY` | page `/admin` |
| `VAPID_PRIVATE_KEY` | pour les notifications | la **clé privée** VAPID (environ 43 caractères). Jamais dans Vercel | page `/admin` |
| `VAPID_SUBJECT` | non | `mailto:bonjour@hormyx.io` (défaut) | une adresse de contact |

**À ne pas ajouter** : `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY`.
Supabase les fournit automatiquement à chaque fonction (et refuse les noms commençant par `SUPABASE_`).

### C. Rien à mettre ailleurs

Pas de variable dans GitHub, ni dans Stripe. Le webhook Stripe pointe simplement vers l'URL de la fonction `stripe-webhook` (étape 4).

---

## Étape 1 : Vercel (5 min)

1. Sur [vercel.com](https://vercel.com), **Add New → Project**, importez le dépôt GitHub `HORMYX`.
2. Gardez les réglages proposés (Vite, `npm run build`, dossier `dist`) et déployez.
3. Notez l'adresse obtenue (ex. `https://hormyx.vercel.app`) : c'est votre `SITE_URL`.

Le site fonctionne déjà en mode aperçu : testez le bilan sur votre téléphone.

## Étape 2 : Supabase, le projet et les tables (10 min)

1. Sur [supabase.com](https://supabase.com), **New project** :
   nom `hormyx`, région **West EU (Paris)** (données de santé : UE obligatoire), mot de passe de base généré et conservé.
2. **SQL Editor → New query** : collez **tout** le contenu du fichier
   [`supabase/setup-complet.sql`](../supabase/setup-complet.sql) (bouton « Copy raw file » sur GitHub), puis **Run**.
   La dernière ligne du résultat doit afficher **« OK : base HORMYX prête (14 tables) »**.
   - Ce fichier installe toute la base d'un coup (il regroupe les 4 fichiers de `supabase/migrations/`).
   - Vous pouvez le relancer sans risque, par exemple après une mise à jour d'HORMYX : ce qui existe déjà est conservé.
   - ⚠️ Désactivez la traduction automatique de Chrome sur supabase.com et github.com (icône de traduction dans la barre d'adresse → « Ne jamais traduire ce site ») : une fois traduit, le code SQL ne fonctionne plus.
3. **Authentication → URL Configuration** (obligatoire, sinon le lien de l'email mène à `localhost:3000`) :
   - Site URL : votre `SITE_URL`, ex. `https://hormyx.io`
   - Redirect URLs : ajoutez `https://hormyx.io/auth/callback` et `https://www.hormyx.io/auth/callback`
4. **Authentication → SMTP Settings** (obligatoire avant d'avoir des clientes) : le service d'envoi intégré de Supabase
   n'écrit qu'aux membres de votre équipe Supabase, quelques emails par heure. Branchez un service d'envoi, par exemple **Resend** :
   - resend.com → Domains → Add domain `hormyx.io` → ajoutez chez votre registraire les enregistrements DNS affichés, attendez « Verified » ;
   - resend.com → API Keys → Create (permission « Sending access ») ;
   - Supabase → SMTP : hôte `smtp.resend.com`, port `465`, utilisateur `resend`, mot de passe = la clé Resend,
     expéditeur `bonjour@hormyx.io`, nom `HORMYX`.
5. **Authentication → Email Templates → Magic Link** (modifiable une fois le SMTP branché) :
   - Sujet : `Votre code de connexion HORMYX`
   - Corps : collez le contenu de [`supabase/templates/magic_link.html`](../supabase/templates/magic_link.html) (code de connexion + lien).
   - Sans ce modèle, l'email (en anglais) ne contient que le lien : la connexion marche quand même, le code en plus est seulement plus pratique.
6. **Authentication → Sign In / Providers → Email** : laissez activé. Google et Apple sont facultatifs : une fois activés dans Supabase,
   ajoutez `VITE_AUTH_PROVIDERS=google,apple` dans Vercel pour afficher les boutons (sinon ils restent cachés).

## Étape 3 : Supabase, les 11 fonctions serveur (15 min)

Pour chaque fonction ci-dessous : **Edge Functions → Deploy a new function → Via Editor**,
donnez **exactement** le nom indiqué, remplacez tout le code par le contenu du fichier, puis **Deploy**.

| Nom de la fonction | Fichier à coller | « Verify JWT » |
|---|---|---|
| `save-plan` | [`deploy/supabase-functions/save-plan.ts`](../deploy/supabase-functions/save-plan.ts) | **activé** |
| `create-portal-session` | [`deploy/supabase-functions/create-portal-session.ts`](../deploy/supabase-functions/create-portal-session.ts) | **activé** |
| `delete-account` | [`deploy/supabase-functions/delete-account.ts`](../deploy/supabase-functions/delete-account.ts) | **activé** |
| `scan-plate` | [`deploy/supabase-functions/scan-plate.ts`](../deploy/supabase-functions/scan-plate.ts) | **activé** |
| `coach` | [`deploy/supabase-functions/coach.ts`](../deploy/supabase-functions/coach.ts) | **activé** |
| `create-checkout-session` | [`deploy/supabase-functions/create-checkout-session.ts`](../deploy/supabase-functions/create-checkout-session.ts) | **désactivé** |
| `claim-checkout` | [`deploy/supabase-functions/claim-checkout.ts`](../deploy/supabase-functions/claim-checkout.ts) | **désactivé** |
| `stripe-webhook` | [`deploy/supabase-functions/stripe-webhook.ts`](../deploy/supabase-functions/stripe-webhook.ts) | **désactivé** |
| `pause-subscription` | [`deploy/supabase-functions/pause-subscription.ts`](../deploy/supabase-functions/pause-subscription.ts) | **activé** |
| `daily-jobs` | [`deploy/supabase-functions/daily-jobs.ts`](../deploy/supabase-functions/daily-jobs.ts) | **désactivé** |
| `email-preferences` | [`deploy/supabase-functions/email-preferences.ts`](../deploy/supabase-functions/email-preferences.ts) | **désactivé** |

« Verify JWT » se règle dans la fonction → **Details** (ou **Settings**) → *Enforce JWT verification*.
Les fonctions désactivées sont appelées **avant** la création du compte (paiement), **par Stripe**, par la tâche planifiée
(`daily-jobs`, protégée par `JOBS_SECRET`) ou par le lien de désabonnement des emails (`email-preferences`, protégé par une signature) :
sans ce réglage, elles refusent ces appels.

Astuce : sur GitHub, ouvrez le fichier puis utilisez le bouton « Copy raw file » en haut à droite.

## Étape 4 : Stripe (15 min, en mode Test)

1. **Catalogue de produits → Ajouter un produit** : `HORMYX`, prix **récurrent**, **12,99 EUR**, **mensuel**. Copiez l'identifiant du prix `price_…`.
2. **Paramètres → Paiements → Moyens de paiement** : activez Carte, Apple Pay, Google Pay.
3. **Paramètres → Billing → Portail client** : autorisez la résiliation (à la fin de la période), la mise à jour du moyen de paiement et les factures.
4. **Paramètres → Emails clients** : activez l'envoi des reçus de paiement.
5. **Développeurs → Webhooks → Ajouter une destination** :
   - URL : `https://VOTRE-PROJET.supabase.co/functions/v1/stripe-webhook`
   - Événements :
     `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
     `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`,
     `invoice.paid`, `invoice.payment_failed`
   - Copiez le **secret de signature** `whsec_…`.

## Étape 4 bis : Anthropic, pour le scan d'assiette et le coach (5 min)

1. Créez un compte sur [platform.claude.com](https://platform.claude.com) (c'est la console développeurs d'Anthropic, distincte de claude.ai).
2. **Billing** : ajoutez un moyen de paiement et quelques crédits (5 $ suffisent pour tester).
3. **Settings → Limits** : fixez une **limite de dépense mensuelle** (ex. 50 $) pour éviter toute surprise.
4. **Settings → API Keys → Create Key** : nommez-la `hormyx`, copiez la clé `sk-ant-api…` (elle ne s'affiche qu'une fois).
5. Ajoutez-la dans **Supabase → Edge Functions → Secrets** sous le nom `ANTHROPIC_API_KEY`. Jamais dans Vercel.
6. Pour le RGPD : l'API n'utilise pas vos données pour entraîner ses modèles par défaut ; signez l'accord de traitement des données (DPA) proposé par Anthropic et complétez les lignes « Scan d'assiette » et « Coach IA » de la politique de confidentialité.

Coût indicatif : environ 1 à 2 centimes par scan et par question au coach (modèle Claude Opus 5.5). Les limites par abonnée (15 scans et 30 questions par jour) plafonnent la dépense.

**Coach IA** : la conversation reste sur le téléphone (aucun stockage serveur). Les situations graves (douleur dans la poitrine, idées suicidaires…) sont repérées par des règles fixes, avant l'IA : la réponse renvoie vers le 15 / 112 ou le 3114, sans appeler l'IA. Faites relire le texte du consentement données de santé pour qu'il mentionne l'envoi d'un résumé au fournisseur d'IA.

## Étape 5 : les variables (5 min)

1. **Supabase → Edge Functions → Secrets** : ajoutez les variables du tableau « Dans Supabase ».
2. **Vercel → Settings → Environment Variables** : ajoutez les variables du tableau « Dans Vercel ».
3. **Vercel → Deployments → ⋯ → Redeploy** : obligatoire, les variables `VITE_` sont intégrées au moment du build.

## Étape 6 : tester (10 min)

Sur votre téléphone, avec la carte de test `4242 4242 4242 4242` (date future, CVC au choix) :

1. Faites le bilan : l'écran « Votre plan est prêt » ne doit plus afficher de bandeau « Aperçu ».
2. Payez : vous devez revenir sur votre plan, **déjà connectée**.
3. « Commencer mon programme » → l'écran **Aujourd'hui** s'ouvre.
   Notez un repas (l'anneau de protéines bouge), faites le check-in dans **Suivi**, lancez une séance de 10 min.
   Rechargez la page : tout est conservé (c'est enregistré dans Supabase, tables `meals`, `checkins`, `workouts`).
4. Ouvrez le site en navigation privée → `/app` demande la connexion → recevez le code par email → connectée.
5. Profil (icône en haut à droite) → « Gérer mon abonnement » → le portail Stripe s'ouvre. Résiliez « immédiatement » depuis le tableau de bord Stripe → l'accès se bloque.
6. Stripe → Webhooks → votre endpoint : tous les événements doivent être **en succès** (200).
7. **Assiette → Scanner mon assiette** : prenez une vraie assiette en photo. Le plat, les protéines et un conseil s'affichent en quelques secondes, modifiables avant d'enregistrer.
8. **Suivi** : faites le bilan de la semaine, puis « Créer mon rapport (PDF) » : le rapport s'ouvre et se partage.
   Profil → « Exporter mes données » télécharge un fichier avec toutes vos données.
9. Avec un second compte de test : Profil → « Supprimer mon compte » → l'abonnement est résilié dans Stripe et l'utilisatrice disparaît de Supabase → Authentication → Users.

### Si quelque chose bloque

Sous un message d'erreur, le site affiche un **code** qui dit quoi régler :

| Code affiché | Ce qu'il faut faire |
|---|---|
| `secret_manquant_STRIPE_SECRET_KEY` (ou `_STRIPE_PRICE_ID`, `_SITE_URL`…) | Ce secret manque dans Supabase → Edge Functions → Secrets. Ajoutez-le (nom exact, en majuscules) |
| `stripe_cle_invalide` | `STRIPE_SECRET_KEY` est fausse ou incomplète : recopiez la clé secrète `sk_test_…` en entier |
| `stripe_prix_introuvable` | `STRIPE_PRICE_ID` est faux, ou c'est un prix du mode réel alors que la clé est en mode test (ou l'inverse). Il doit commencer par `price_` |
| `fonction_non_deployee_…` (ex. `fonction_non_deployee_create-checkout-session`) | Cette fonction n'existe pas dans **ce** projet Supabase : déployez-la (étape 3) avec ce nom exact, dans le projet dont l'URL est dans `VITE_SUPABASE_URL` |
| `origine_non_autorisee_…` | La fonction refuse l'adresse du site : corrigez `SITE_URL` / `ALLOWED_ORIGINS` (https://, avec ou sans www, sans `/` final), ou `VITE_SUPABASE_URL` est fausse |
| `hors_ligne` | Le téléphone n'a pas de connexion internet |
| `fonction_injoignable_…` | Cause non identifiée : regardez Supabase → Edge Functions → la fonction → Logs |
| `fonction_introuvable_…` | Aucune fonction ne porte ce nom : vérifiez l'orthographe exacte dans Supabase → Edge Functions |
| `acces_refuse_…` | « Verify JWT » est activé sur une fonction qui doit l'avoir **désactivé** (create-checkout-session, claim-checkout, stripe-webhook) |
| `demarrage_impossible_…` | La fonction plante au démarrage : redéployez-la avec le fichier à jour du dossier `deploy/supabase-functions/` |


| Symptôme | Cause probable |
|---|---|
| Bandeau « Aperçu » toujours visible | Variables Vercel absentes, ou pas de **Redeploy** |
| « Paiement momentanément indisponible » | `STRIPE_SECRET_KEY` ou `STRIPE_PRICE_ID` manquant, ou `create-checkout-session` avec Verify JWT activé |
| Retour de paiement bloqué sur « Confirmation en cours » | `claim-checkout` avec Verify JWT activé, ou `SITE_URL` différent de l'adresse du site |
| Webhooks en erreur 400 dans Stripe | `STRIPE_WEBHOOK_SECRET` incorrect |
| Code de connexion jamais reçu | Pas de SMTP branché (le service intégré n'écrit qu'aux membres de l'équipe Supabase) ou limite d'envoi atteinte : étape 2, point 4 |
| Le lien de l'email ouvre `localhost:3000` | Authentication → URL Configuration : Site URL et Redirect URLs (étape 2, point 3) |
| « Failed to fetch » ou erreur CORS dans la console | l'adresse ouverte n'est pas dans `ALLOWED_ORIGINS` / `SITE_URL` (attention au `www` et au `/` final) |
| « Le scan n'est pas encore activé » | `ANTHROPIC_API_KEY` absente des secrets Supabase |
| « Le coach n'est pas encore activé » | `ANTHROPIC_API_KEY` absente des secrets Supabase |
| « Le coach est momentanément indisponible » | clé Anthropic invalide, crédits épuisés ou limite de dépense atteinte (voir les Logs de `coach`) ; ou table manquante : relancez `supabase/setup-complet.sql` |
| « Le scan est momentanément indisponible » | clé Anthropic invalide, crédits épuisés ou limite de dépense atteinte (voir les Logs de `scan-plate`) |
| `/admin` affiche « Statistiques indisponibles » | `setup-complet.sql` pas relancé depuis l'étape 7 |
| `/admin` affiche « Accès réservé » | votre compte n'est pas dans la table `admins` (étape 7, point 4) |
| « Enregistrement impossible » sur les rappels du profil | `setup-complet.sql` pas relancé depuis l'étape 7 |
| Aucun rappel ni email | tâche planifiée absente ou `JOBS_SECRET` différent du coffre (étape 7, point 8), ou `RESEND_API_KEY` manquante |
| Le bouton « Recevoir le rappel en notification » n'apparaît pas | `VITE_VAPID_PUBLIC_KEY` absente de Vercel (ou pas de Redeploy) ; sur iPhone, l'app doit être sur l'écran d'accueil |
| `fonction_non_deployee_pause-subscription` | déployez `pause-subscription` (étape 3) |
| « la fonction public.touch_updated_at() n'existe pas » dans Supabase | le 1er fichier n'a pas été exécuté : lancez `supabase/setup-complet.sql` en entier |
| « Enregistrement impossible » sur le bilan de la semaine | la base n'est pas complète : lancez `supabase/setup-complet.sql` en entier |
| « Enregistrement impossible » sur un repas, une séance ou un check-in | la base n'est pas complète : lancez `supabase/setup-complet.sql` en entier |

Les erreurs détaillées sont visibles dans **Supabase → Edge Functions → la fonction → Logs**.

## Passer en réel

Dans Stripe, désactivez le mode Test, recréez le prix et le webhook en mode réel, puis remplacez
`STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` et `STRIPE_WEBHOOK_SECRET` dans les secrets Supabase.

## Essai gratuit (option à tester)

`STRIPE_TRIAL_DAYS=3` dans Supabase **et** `VITE_TRIAL_DAYS=3` dans Vercel (puis Redeploy).
Le bouton devient « Essayer gratuitement » et les mentions de prélèvement s'adaptent.

---

## Étape 7 : rappels, emails d'accompagnement, pause, page admin (20 min)

1. **Base** : SQL Editor → New query → collez **tout** [`supabase/setup-complet.sql`](../supabase/setup-complet.sql) → **Run**.
   Il se relance sans risque : il n'ajoute que ce qui manque (tables `push_subscriptions`, `message_log`, `funnel_counts`, `admins`…).
2. **Fonctions** : déployez `pause-subscription`, `daily-jobs`, `email-preferences` (tableau de l'étape 3)
   et **redéployez** `create-portal-session` et `stripe-webhook` avec les fichiers à jour.
3. **Stripe → Paramètres → Portail client** : vérifiez que **Résilier l'abonnement** est activé (sinon le bouton
   « Continuer vers la résiliation » ouvre le portail normal).
4. **Votre accès admin** : SQL Editor, en remplaçant l'adresse par la vôtre :
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'votre@adresse.fr' on conflict do nothing;
   ```
5. **Clés des notifications** : connectez-vous sur le site, ouvrez `https://hormyx.io/admin` → **Générer les clés**. Copiez :
   - la clé publique dans **Vercel** (`VITE_VAPID_PUBLIC_KEY`) **et** dans les secrets Supabase (`VAPID_PUBLIC_KEY`) ;
   - la clé privée **uniquement** dans les secrets Supabase (`VAPID_PRIVATE_KEY`).
   Puis Vercel → Deployments → ⋯ → **Redeploy**. À faire une seule fois.
6. **Clé Resend** : Resend → API Keys → Create API Key (Sending access) → secret Supabase `RESEND_API_KEY`.
7. **Tâche planifiée** (toutes les 15 minutes) : Integrations → **Cron** → activer, et **Vault** (coffre) s'il le demande. Puis SQL Editor :
   ```sql
   create extension if not exists pg_cron;
   create extension if not exists pg_net with schema extensions;
   select vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'hormyx_jobs_secret');
   select decrypted_secret from vault.decrypted_secrets where name = 'hormyx_jobs_secret';
   ```
   Copiez la valeur affichée dans le secret Supabase `JOBS_SECRET` (Edge Functions → Secrets). Puis :
   ```sql
   select cron.schedule('hormyx-daily-jobs', '*/15 * * * *', $$
     select net.http_post(
       url := 'https://VOTRE-PROJET.supabase.co/functions/v1/daily-jobs',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret',
         (select decrypted_secret from vault.decrypted_secrets where name = 'hormyx_jobs_secret')),
       body := '{}'::jsonb,
       timeout_milliseconds := 60000
     );
   $$);
   ```
   (remplacez `VOTRE-PROJET` par l'identifiant de votre projet, celui de `VITE_SUPABASE_URL`).
8. **Vérifier** : 15 minutes plus tard, `select status_code, content from net._http_response order by id desc limit 3;`
   doit montrer `200` et un petit bilan (`rappels_push`, `emails`…). `401` : `JOBS_SECRET` différent du coffre.

Ce que fait la tâche, en heure de Paris :
- **rappel quotidien** à l'heure choisie dans le profil (par pas de 15 min), seulement si rien n'a été noté ce jour-là :
  notification sur les téléphones abonnés, sinon email ;
- **emails d'accompagnement** entre 10 h et 20 h : J+1, J+3, J+7, relance après 4 jours sans activité, et bilan du dimanche
  (ce qui a progressé + le seul ajustement de la semaine). Désabonnement en un clic (lien en bas de chaque email, et dans le profil) ;
- jamais deux fois le même message (table `message_log`).

Notifications sur iPhone : elles ne fonctionnent qu'une fois HORMYX **ajouté à l'écran d'accueil** (iOS 16.4 ou plus) ;
sinon le rappel arrive par email. Sur Android, elles fonctionnent directement dans Chrome.

**Avant de partir** : « Résilier mon abonnement » (profil) propose d'abord une **pause d'un mois** (aucun prélèvement,
accès suspendu, données conservées, reprise automatique ou anticipée), sans bloquer la résiliation.

**Page admin** (`/admin`) : visites, taux de fin du bilan, taux écran de paiement → achat, abonnées actives, pauses,
résiliations, MRR (abonnées payantes × 12,99 € TTC). Les visites sont des **compteurs anonymes** (aucun cookie) :
ils démarrent le jour de la mise en ligne de l'étape 7.

---

## Étape 8 : réparation du tunnel (mesure fine, bilan en 10 questions, offres A/B, relance) (20 min)

Tout est sur la branche `claude/reparation-tunnel`. Vercel en fait un **aperçu** (Preview) : rien ne change sur hormyx.io tant que la branche n'est pas fusionnée.

### 8.1 La base : un seul fichier SQL, uniquement des ajouts
Supabase → **SQL Editor** → New query → collez le contenu de
[`supabase/migrations/20261224000000_tunnel.sql`](../supabase/migrations/20261224000000_tunnel.sql) → **Run**.
Il crée 2 tableaux (`funnel_events` : étapes anonymes ; `leads` : emails laissés avec accord) et 4 fonctions. Il ne modifie ni ne supprime aucune donnée existante.
(Le fichier unique `supabase/setup-complet.sql` le contient aussi et reste relançable.)

### 8.2 Les fonctions à redéployer (onglet Code → coller → Deploy)
| Fonction | Fichier | Verify JWT |
|---|---|---|
| `create-checkout-session` | [`deploy/supabase-functions/create-checkout-session.ts`](../deploy/supabase-functions/create-checkout-session.ts) | **désactivé** |
| `stripe-webhook` | [`deploy/supabase-functions/stripe-webhook.ts`](../deploy/supabase-functions/stripe-webhook.ts) | **désactivé** |
| `save-plan` | [`deploy/supabase-functions/save-plan.ts`](../deploy/supabase-functions/save-plan.ts) | activé |
| `daily-jobs` | [`deploy/supabase-functions/daily-jobs.ts`](../deploy/supabase-functions/daily-jobs.ts) | **désactivé** |
| `email-preferences` | [`deploy/supabase-functions/email-preferences.ts`](../deploy/supabase-functions/email-preferences.ts) | **désactivé** |

Ordre à respecter au moment de la mise en production : **1) le SQL, 2) les fonctions, 3) fusionner la branche** (Vercel publie alors le site).
Les nouvelles fonctions marchent avec l'ancien site : les étapes 1 et 2 peuvent être faites à l'avance sans risque.
À l'inverse, le nouveau site a besoin de la nouvelle `save-plan` (le bilan n'a plus de prénom) : ne fusionnez pas avant de l'avoir redéployée.

### 8.3 Variables
**Vercel** (Settings → Environment Variables) :
| Nom | Valeur | Rôle |
|---|---|---|
| `VITE_OFFRES` | `A` (défaut), `B`, ou `A,B` | Offre(s) présentée(s). `A,B` = test A/B : chaque visiteuse est tirée au sort une fois. |
| `VITE_PRIX_ANNUEL` | ex. `99` | Prix affiché de la formule annuelle. Vide = pas de formule annuelle. |
| `VITE_AFFICHER_EMPLACEMENTS` | `true` sur **Preview uniquement** | Montre les cadres [À REMPLIR] sur l'aperçu. Jamais en Production. |

**Supabase → Edge Functions → Secrets** :
| Nom | Valeur | Rôle |
|---|---|---|
| `OFFRES` | la même valeur que `VITE_OFFRES` | Le serveur n'applique que les offres listées ici (sinon le site affiche « offre non disponible » au lieu d'un autre prix). |
| `STRIPE_PRICE_ID_ANNUEL` | `price_…` d'un prix **annuel** (Récurrent → Annuel) | Formule annuelle. Le serveur vérifie que c'est bien un prix annuel. |
| `META_PIXEL_ID` | l'ID du pixel (le même que `VITE_META_PIXEL_ID`) | Envoi de l'achat à Meta par le serveur (API Conversions). |
| `META_CAPI_TOKEN` | Gestionnaire d'événements → votre pixel → Paramètres → API Conversions → **Générer un jeton d'accès** | Idem. Secret : jamais dans Vercel. |

L'offre B (1 € pendant 7 jours, puis 12,99 €/mois) n'a besoin d'aucun nouveau prix Stripe : le 1 € est ajouté par le serveur.
Testez-la une fois en mode Test Stripe avant de l'ouvrir au public.

### 8.4 Vérifier que la mesure fonctionne (page /admin)
1. Ouvrez hormyx.io (ou l'aperçu Vercel) en navigation privée, avec `?utm_source=test&utm_campaign=verif` à la fin de l'adresse.
2. Choisissez une tranche d'âge, répondez à 3 ou 4 questions.
3. Ouvrez /admin : le tableau **Abandon par étape du bilan** montre 1 personne sur la visite et sur chaque écran atteint ; **Tunnel par source** montre une ligne `test`.
4. Après un vrai achat : la ligne **Achat (confirmé par Stripe)** passe à 1 (elle vient du webhook, pas du navigateur).
5. Meta : Gestionnaire d'événements → votre pixel → **Tester les événements** : `ViewContent` (accueil), `Lead` (bilan terminé), `InitiateCheckout` (paiement), `Purchase` (navigateur et serveur, comptés une seule fois grâce au même `event_id`). Uniquement si la visiteuse a accepté les cookies publicitaires.

## Pour les développeurs

- Après une modification dans `supabase/functions/`, régénérez les fichiers à coller : `npm run bundle:functions` (Deno requis).
- Alternative en ligne de commande : `npx supabase link`, `npx supabase db push`, `npx supabase functions deploy`, `npx supabase secrets set --env-file supabase/functions/.env`.
- Vérifications : `npm test`, `npm run test:db`, `npm run check:functions`, `npm run test:e2e`.
