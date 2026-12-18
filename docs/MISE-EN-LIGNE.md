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

## Récapitulatif : quelle variable va où

> ⚠️ **Règle d'or** : tout ce qui commence par `VITE_` est **visible publiquement** dans le site.
> Ne mettez **jamais** `sk_…`, `whsec_…` ni la clé secrète / service_role de Supabase dans Vercel.

### Dans Vercel (Settings → Environment Variables)

| Variable | Valeur | Où la trouver |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://xxxx.supabase.co` | Supabase → Project Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | clé **publique** (`anon` ou `sb_publishable_…`) | Supabase → Project Settings → API Keys |
| `VITE_TRIAL_DAYS` | `0` | `0` = pas d'essai gratuit |
| `VITE_POSTHOG_KEY`, `VITE_META_PIXEL_ID`, `VITE_TIKTOK_PIXEL_ID` | facultatif | vos outils d'analytics |

### Dans Supabase (Edge Functions → Secrets)

| Variable | Valeur | Où la trouver |
|---|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_…` | Stripe → Développeurs → Clés API (mode Test) |
| `STRIPE_PRICE_ID` | `price_…` | Stripe → Catalogue de produits → HORMYX → le prix |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` | Stripe → Développeurs → Webhooks → votre endpoint → Secret de signature |
| `SITE_URL` | `https://hormyx.vercel.app` | l'adresse de votre site, **sans `/` à la fin** |
| `STRIPE_TRIAL_DAYS` | `0` | facultatif, identique à `VITE_TRIAL_DAYS` |

`SUPABASE_URL` et la clé service sont fournies automatiquement aux fonctions : ne les ajoutez pas.

---

## Étape 1 : Vercel (5 min)

1. Sur [vercel.com](https://vercel.com), **Add New → Project**, importez le dépôt GitHub `HORMYX`.
2. Gardez les réglages proposés (Vite, `npm run build`, dossier `dist`) et déployez.
3. Notez l'adresse obtenue (ex. `https://hormyx.vercel.app`) : c'est votre `SITE_URL`.

Le site fonctionne déjà en mode aperçu : testez le bilan sur votre téléphone.

## Étape 2 : Supabase, le projet et les tables (10 min)

1. Sur [supabase.com](https://supabase.com), **New project** :
   nom `hormyx`, région **West EU (Paris)** (données de santé : UE obligatoire), mot de passe de base généré et conservé.
2. **SQL Editor → New query** : collez tout le contenu du fichier
   [`supabase/migrations/20261218000000_init.sql`](../supabase/migrations/20261218000000_init.sql), puis **Run**.
   Vous devez voir « Success. No rows returned ».
3. **Authentication → URL Configuration** :
   - Site URL : votre `SITE_URL`
   - Redirect URLs : ajoutez `https://votre-site/auth/callback`
4. **Authentication → Email Templates → Magic Link** :
   - Sujet : `Votre code de connexion HORMYX`
   - Corps : collez le contenu de [`supabase/templates/magic_link.html`](../supabase/templates/magic_link.html) (code à 6 chiffres + lien).
5. **Authentication → Sign In / Providers → Email** : laissez activé. Google et Apple sont facultatifs au lancement.
6. Avant le lancement réel : **Authentication → SMTP Settings**, branchez un service d'envoi (Brevo, Resend…). L'envoi intégré de Supabase est limité à quelques emails par heure, suffisant pour tester.

## Étape 3 : Supabase, les 5 fonctions serveur (15 min)

Pour chaque fonction ci-dessous : **Edge Functions → Deploy a new function → Via Editor**,
donnez **exactement** le nom indiqué, remplacez tout le code par le contenu du fichier, puis **Deploy**.

| Nom de la fonction | Fichier à coller | « Verify JWT » |
|---|---|---|
| `save-plan` | [`deploy/supabase-functions/save-plan.ts`](../deploy/supabase-functions/save-plan.ts) | **activé** |
| `create-portal-session` | [`deploy/supabase-functions/create-portal-session.ts`](../deploy/supabase-functions/create-portal-session.ts) | **activé** |
| `create-checkout-session` | [`deploy/supabase-functions/create-checkout-session.ts`](../deploy/supabase-functions/create-checkout-session.ts) | **désactivé** |
| `claim-checkout` | [`deploy/supabase-functions/claim-checkout.ts`](../deploy/supabase-functions/claim-checkout.ts) | **désactivé** |
| `stripe-webhook` | [`deploy/supabase-functions/stripe-webhook.ts`](../deploy/supabase-functions/stripe-webhook.ts) | **désactivé** |

« Verify JWT » se règle dans la fonction → **Details** (ou **Settings**) → *Enforce JWT verification*.
Les trois fonctions désactivées sont appelées **avant** la création du compte (paiement) ou **par Stripe** : sans ce réglage, le paiement échoue.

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

## Étape 5 : les variables (5 min)

1. **Supabase → Edge Functions → Secrets** : ajoutez les variables du tableau « Dans Supabase ».
2. **Vercel → Settings → Environment Variables** : ajoutez les variables du tableau « Dans Vercel ».
3. **Vercel → Deployments → ⋯ → Redeploy** : obligatoire, les variables `VITE_` sont intégrées au moment du build.

## Étape 6 : tester (10 min)

Sur votre téléphone, avec la carte de test `4242 4242 4242 4242` (date future, CVC au choix) :

1. Faites le bilan : l'écran « Votre plan est prêt » ne doit plus afficher de bandeau « Aperçu ».
2. Payez : vous devez revenir sur votre plan, **déjà connectée**.
3. « Commencer mon programme » → l'espace abonnée s'ouvre.
4. Ouvrez le site en navigation privée → `/app` demande la connexion → recevez le code par email → connectée.
5. « Gérer mon abonnement » → le portail Stripe s'ouvre. Résiliez « immédiatement » depuis le tableau de bord Stripe → l'accès se bloque.
6. Stripe → Webhooks → votre endpoint : tous les événements doivent être **en succès** (200).

### Si quelque chose bloque

| Symptôme | Cause probable |
|---|---|
| Bandeau « Aperçu » toujours visible | Variables Vercel absentes, ou pas de **Redeploy** |
| « Paiement momentanément indisponible » | `STRIPE_SECRET_KEY` ou `STRIPE_PRICE_ID` manquant, ou `create-checkout-session` avec Verify JWT activé |
| Retour de paiement bloqué sur « Confirmation en cours » | `claim-checkout` avec Verify JWT activé, ou `SITE_URL` différent de l'adresse du site |
| Webhooks en erreur 400 dans Stripe | `STRIPE_WEBHOOK_SECRET` incorrect |
| Code de connexion jamais reçu | Limite d'envoi Supabase atteinte : branchez un SMTP |

Les erreurs détaillées sont visibles dans **Supabase → Edge Functions → la fonction → Logs**.

## Passer en réel

Dans Stripe, désactivez le mode Test, recréez le prix et le webhook en mode réel, puis remplacez
`STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` et `STRIPE_WEBHOOK_SECRET` dans les secrets Supabase.

## Essai gratuit (option à tester)

`STRIPE_TRIAL_DAYS=3` dans Supabase **et** `VITE_TRIAL_DAYS=3` dans Vercel (puis Redeploy).
Le bouton devient « Essayer gratuitement » et les mentions de prélèvement s'adaptent.

---

## Pour les développeurs

- Après une modification dans `supabase/functions/`, régénérez les fichiers à coller : `npm run bundle:functions` (Deno requis).
- Alternative en ligne de commande : `npx supabase link`, `npx supabase db push`, `npx supabase functions deploy`, `npx supabase secrets set --env-file supabase/functions/.env`.
- Vérifications : `npm test`, `npm run test:db`, `npm run check:functions`, `npm run test:e2e`.
