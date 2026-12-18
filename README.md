# HORMYX

Application web (PWA, mobile-first) qui aide les femmes de 40 à 60 ans en périménopause et ménopause à garder leur muscle et maîtriser leur ventre : **scanner son assiette, faire sa séance, noter ses symptômes**.

Stack : React + Vite + TypeScript + Tailwind CSS v4. Supabase (UE) et Stripe arrivent à l'étape 2.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # calculs du plan
npm run build
```

Variables d'environnement : copier `.env.example` en `.env.local`. Sans clés, les analytics restent inactives.

## Avancement (ordre de construction du cahier des charges)

| Étape | Contenu | État |
|---|---|---|
| 1 | Landing + onboarding complet + révélation du plan (sans compte) | ✅ livré |
| 2 | Auth Supabase + Stripe abonnement + webhooks + blocage d'accès | écrans `/compte` et `/abonnement` prêts (aperçu), branchement à faire |
| 3 | Aujourd'hui + Séances + Check-in | à faire |
| 4 | Scan d'assiette IA + Assiette | à faire |
| 5 | Suivi, insights, rapport PDF | à faire |
| 6 | Coach IA | à faire |
| 7 | Rappels, emails, rétention, admin | à faire |

## Parcours

- `/` landing · `/bilan` onboarding (24 écrans, reprise automatique) · `/plan` révélation du plan · `/compte` sauvegarde du plan · `/abonnement` paywall · `/connexion` · `/legal/*`

## Où modifier quoi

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
- Les réponses de l'onboarding sont stockées en local (`localStorage`) en attendant le compte.

## À valider avant lancement

- Contenus nutritionnels à faire valider par une diététicienne diplômée.
- Statistique « 44 % des Françaises… » (source Allodocteurs) : vérifier la source exacte.
- Mentions légales, CGV, politiques : à compléter et à faire relire.
- Hébergement des données de santé : vérifier si une certification HDS est requise pour votre cas.
