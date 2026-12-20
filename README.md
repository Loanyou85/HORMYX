# HORMYX

Application web (PWA, mobile-first) qui aide les femmes de 40 à 60 ans en périménopause et ménopause à garder leur muscle et maîtriser leur ventre : **scanner son assiette, faire sa séance, noter ses symptômes**.

Stack : React + Vite + TypeScript + Tailwind CSS v4 · Supabase (région UE : base, auth, Edge Functions) · Stripe (abonnement).

**Mise en ligne (Vercel, Supabase, Stripe), sans ligne de commande : voir [docs/MISE-EN-LIGNE.md](docs/MISE-EN-LIGNE.md).** Sans configuration, le site tourne en mode aperçu (paiement simulé).

## Démarrer

```bash
npm install
npm run dev              # http://localhost:5173
npm test                 # calcul du plan, validation serveur, Stripe
npm run test:db          # tables + RLS (PostgreSQL local)
npm run check:functions  # types des Edge Functions (Deno)
npm run test:e2e         # tunnel de paiement contre un faux backend (Playwright)
npm run build
```

Après toute modification de `src/lib/plan.ts` : `npm run sync:shared` (copie le calcul vers les fonctions serveur ; un test vérifie que les deux sont identiques).

Variables d'environnement : copier `.env.example` en `.env.local`. Sans clés, les analytics restent inactives.

## Avancement (ordre de construction du cahier des charges)

| Étape | Contenu | État |
|---|---|---|
| 1 | Landing + onboarding complet + révélation du plan (sans compte) | ✅ livré |
| 2 | Auth Supabase + Stripe abonnement + webhooks + blocage d'accès | ✅ livré (à configurer : voir docs/MISE-EN-LIGNE.md) |
| 3 | Aujourd'hui + Séances (lecteur minuté, 16 exercices animés, progression) + Check-in + Assiette manuelle + Profil (mode sombre, suppression de compte) | ✅ livré |
| 4 | Scan d'assiette IA (Claude, côté serveur) + recherche d'aliments + idées de repas selon l'alimentation + liste de courses | ✅ livré (clé `ANTHROPIC_API_KEY` à ajouter) |
| 5 | Suivi : bilan hebdo (tour de taille, poids, force), courbes 4/12 semaines, observations automatiques, rapport médecin PDF, export des données | ✅ livré |
| 6 | Coach IA (bouton flottant, réponses courtes basées sur le profil et le suivi, garde-fous, renvoi 15 / 112 / 3114, 30 questions par jour, conversation gardée sur le téléphone) | ✅ livré (fonction `coach` + table `coach_usage` à ajouter) |
| 7 | Rappel quotidien (notification ou email), emails J+1 / J+3 / J+7 / relance / bilan du dimanche, focus du mois, badges, « Avant de partir » (pause 1 mois), page admin (entonnoir, abonnées, MRR) | ✅ livré (étape 7 de docs/MISE-EN-LIGNE.md à faire) |

## Parcours

Le tunnel est pensé pour convertir : **le verdict et le plan se débloquent au paiement**, juste après le questionnaire, sans inscription préalable.

- `/` landing
- `/bilan` questionnaire (14 écrans, 13 si l'âge est choisi sur l'accueil ; questions faciles d'abord, consentement santé juste avant la première question de santé, prénom à la fin ; reprise automatique)
- `/plan` fin du bilan : verdict verrouillé + paiement ; après paiement, verdict et plan complets
- `/merci` retour de Stripe : compte créé avec l'email du paiement, connexion automatique
- `/connexion` abonnées : code ou lien par email, Google, Apple
- `/app` espace abonnée (bloqué sans abonnement actif)
- `/legal/*`

## Où modifier quoi

- **Tables et règles d'accès (RLS)** : `supabase/migrations/`.
- **Fonctions serveur** : `supabase/functions/` (`save-plan`, `create-checkout-session`, `claim-checkout`, `create-portal-session`, `stripe-webhook`).
  Versions « un fichier » à coller dans le tableau de bord Supabase : `deploy/supabase-functions/` (régénérer avec `npm run bundle:functions`).
- **Écran de paiement** : `src/pages/Paywall.tsx`.
- **Calculs du plan** : `src/lib/plan.ts` (code pur, testé dans `plan.test.ts`, prévu pour être exécuté dans une Edge Function à l'étape 2).
- **Questions de l'onboarding** : `src/onboarding/steps.ts`.
- **Bandeau de confiance, avis, réseaux sociaux, prix, mention légale** : `src/config.ts`. Les listes vides masquent leur section : n'y mettre **que du vrai**.
- **Pages légales** : `src/pages/Legal.tsx`. Les passages entre crochets sont à compléter et à faire relire.
- **Logo** : `assets/logo-source.webp` (fichier fourni), décliné par `python3 scripts/process_logo.py` en favicon et icônes PWA sans modification du dessin.
- **Couleurs et typos** : `src/index.css`.

## Choix à connaître

- **Polices auto-hébergées** (Fontsource) : pas d'appel à Google Fonts, ce qui évite un transfert d'IP vers Google (RGPD) et accélère le chargement mobile.
- **Cookies (CNIL)** : rien n'est chargé avant le choix ; « Tout refuser » a le même poids que « Tout accepter » ; choix conservé 6 mois.
- **Données de santé** : consentement explicite dans l'onboarding ; les réponses du bilan ne sont jamais envoyées aux pixels Meta et TikTok, qui ne reçoivent que les événements du tunnel ; PostHog sans enregistrement d'écran.
- Les réponses du bilan restent sur l'appareil jusqu'au paiement, puis sont envoyées au serveur (plan recalculé côté serveur) et effacées de l'appareil.
- L'accès est vérifié côté serveur : une utilisatrice ne lit que ses propres données (RLS) et ne peut ni écrire son plan ni s'attribuer un abonnement.

## À valider avant lancement

- Contenus nutritionnels à faire valider par une diététicienne diplômée.
- Statistique « 44 % des Françaises… » (source Allodocteurs) : vérifier la source exacte.
- Mentions légales, CGV, politiques : à compléter et à faire relire.
- Hébergement des données de santé : vérifier si une certification HDS est requise pour votre cas.
