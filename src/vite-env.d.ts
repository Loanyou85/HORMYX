/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_POSTHOG_KEY?: string;
  readonly VITE_POSTHOG_HOST?: string;
  readonly VITE_META_PIXEL_ID?: string;
  readonly VITE_TIKTOK_PIXEL_ID?: string;
}
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Jours d'essai gratuit affichés (doit correspondre à STRIPE_TRIAL_DAYS côté serveur). */
  readonly VITE_TRIAL_DAYS?: string;
  /** Connexions Google / Apple à afficher, une fois activées dans Supabase : ex. « google,apple ». Vide = aucune. */
  readonly VITE_AUTH_PROVIDERS?: string;
  /** Clé publique VAPID des notifications de rappel (la même que le secret Supabase VAPID_PUBLIC_KEY). */
  readonly VITE_VAPID_PUBLIC_KEY?: string;
}
