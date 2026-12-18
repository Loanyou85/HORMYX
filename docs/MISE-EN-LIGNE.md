# Mise en ligne : Supabase + Stripe

Ce guide branche le vrai paiement. Tant que ce n'est pas fait, le site tourne en **mode aperçu** : le bouton de paiement simule l'achat pour tester le tunnel.

Durée : environ 1 heure. Commencez en **mode test Stripe**, puis passez en mode réel à la fin.

## Le tunnel de vente

```
Landing → Bilan (24 écrans) → « Votre plan est prêt » (verdict verrouillé)
→ Stripe Checkout (email + carte / Apple Pay / Google Pay)
→ /merci : compte créé avec l'email du paiement, connexion automatique
→ Révélation du plan → Espace abonnée
```

Aucune inscription avant de payer : le compte est créé automatiquement à partir de l'email saisi chez Stripe. Pour se reconnecter plus tard, l'abonnée reçoit un code à 6 chiffres par email (ou Google / Apple).

## 1. Supabase (données de santé : région UE obligatoire)

1. Créez un projet sur [supabase.com](https://supabase.com) en région **Paris (eu-west-3)** ou **Frankfurt (eu-central-1)**.
2. En local, liez le projet et créez les tables :
   ```bash
   npx supabase login
   npx supabase link --project-ref VOTRE_REF
   npx supabase db push
   ```
3. **Authentication → URL Configuration**
   - Site URL : `https://votre-domaine.fr`
   - Redirect URLs : `https://votre-domaine.fr/auth/callback`
4. **Authentication → Email Templates → Magic Link** : sujet « Votre code de connexion HORMYX », et collez le contenu de `supabase/templates/magic_link.html` (il affiche le code à 6 chiffres **et** le lien).
5. **Authentication → SMTP** : configurez un vrai service d'envoi (Brevo, Resend, Postmark…). L'envoi intégré de Supabase est limité à quelques emails par heure.
6. **Authentication → Providers** : activez Google et Apple (identifiants à créer chez Google Cloud et Apple Developer). Facultatif au lancement : le code par email suffit.
7. **Project Settings → API** : récupérez l'URL du projet et la clé publique (anon / publishable) pour le front.

## 2. Stripe

1. **Produits** : créez « HORMYX », prix récurrent **12,99 EUR / mois**. Notez l'identifiant `price_…`.
2. **Paramètres → Moyens de paiement** : activez Carte, Apple Pay et Google Pay.
3. **Paramètres → Customer Portal** : autorisez la résiliation (fin de période), la mise à jour du moyen de paiement et l'historique des factures. Lien de retour : `https://votre-domaine.fr/app`.
4. **Paramètres → Emails clients** : activez les reçus de paiement (ils servent de confirmation sur support durable).
5. **Développeurs → Webhooks** : ajoutez l'endpoint
   `https://VOTRE_REF.supabase.co/functions/v1/stripe-webhook`
   avec les événements :
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_failed`.
   Notez le secret de signature `whsec_…`.

## 3. Fonctions serveur (Edge Functions)

```bash
cp supabase/functions/.env.example supabase/functions/.env   # puis remplissez-le
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy
```

Les fonctions `create-checkout-session`, `claim-checkout` et `stripe-webhook` sont publiques (paiement avant inscription, appels de Stripe) : c'est réglé dans `supabase/config.jsonc`.

## 4. Front (Vercel, Netlify…)

Variables d'environnement :

| Variable | Valeur |
|---|---|
| `VITE_SUPABASE_URL` | URL du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | clé publique (jamais la clé secrète) |
| `VITE_TRIAL_DAYS` | `0` (ou le nombre de jours d'essai, identique à `STRIPE_TRIAL_DAYS`) |
| `VITE_POSTHOG_KEY`, `VITE_META_PIXEL_ID`, `VITE_TIKTOK_PIXEL_ID` | facultatif |

Commande de build : `npm run build`, dossier : `dist`. Les réécritures d'URL sont déjà prévues (`vercel.json`, `public/_redirects`).

## 5. Tester avant d'ouvrir

En mode test Stripe, avec la carte `4242 4242 4242 4242` :

1. Faites le bilan, payez : vous devez arriver sur votre plan, déjà connectée.
2. Ouvrez `/app` dans une navigation privée : la connexion est demandée. Connectez-vous avec le code reçu par email.
3. « Gérer mon abonnement » → résiliez : à la fin de la période, l'accès se bloque.
4. Dans Stripe → Webhooks, vérifiez que tous les événements sont en succès.

Puis passez Stripe en mode réel : nouveau prix, nouvelle clé `sk_live_…`, nouveau webhook, et mettez à jour les secrets.

## Essai gratuit (option à tester)

Mettez `STRIPE_TRIAL_DAYS=3` (serveur) et `VITE_TRIAL_DAYS=3` (front). Le bouton devient « Essayer gratuitement » et les mentions de prélèvement s'adaptent.

## Vérifications automatiques

```bash
npm test                 # calcul du plan, validation serveur, Stripe (signature des webhooks)
npm run test:db          # tables + règles d'accès (PostgreSQL local requis)
npm run check:functions  # types des fonctions serveur (Deno requis)
npm run test:e2e         # tunnel complet contre un faux backend (Playwright requis)
```
