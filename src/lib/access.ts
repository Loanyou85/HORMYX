/**
 * Accès au plan et au programme : réservé aux abonnées (active / trialing).
 * En mode aperçu (Supabase non configuré), un « paiement simulé » local
 * permet de tester le tunnel de bout en bout.
 */
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { backendReady, callFunction, supabase } from "./supabase";
import { computePlan, emptyAnswers, type Answers, type Plan, type PlanAdjustments } from "./plan";
import { loadAdjustments, loadOnboarding, resetOnboarding } from "./storage";

const PREVIEW_KEY = "hormyx.preview-unlocked";
export const previewUnlocked = () => localStorage.getItem(PREVIEW_KEY) === "1";
export const setPreviewUnlocked = (v: boolean) => (v ? localStorage.setItem(PREVIEW_KEY, "1") : localStorage.removeItem(PREVIEW_KEY));

export interface AccessState {
  loading: boolean;
  session: Session | null;
  subscriber: boolean;
  /** Abonnement en pause (« Avant de partir ») : l'app est suspendue, les données conservées. */
  paused: boolean;
  refresh: () => Promise<void>;
}

export async function isSubscriber(): Promise<boolean> {
  if (!supabase) return previewUnlocked();
  const { data, error } = await supabase.rpc("is_subscriber");
  return !error && data === true;
}

async function isPaused(): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.from("subscriptions").select("id").eq("paused", true).in("status", ["active", "trialing", "paused"]).limit(1);
  return !error && (data?.length ?? 0) > 0;
}

export function useAccess(): AccessState {
  const [state, setState] = useState<Omit<AccessState, "refresh">>({ loading: true, session: null, subscriber: false, paused: false });

  const refresh = useCallback(async () => {
    if (!supabase) {
      setState({ loading: false, session: null, subscriber: previewUnlocked(), paused: false });
      return;
    }
    const { data } = await supabase.auth.getSession();
    const subscriber = data.session ? await isSubscriber() : false;
    const paused = data.session && !subscriber ? await isPaused() : false;
    setState({ loading: false, session: data.session, subscriber, paused });
  }, []);

  useEffect(() => {
    void refresh();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") void refresh();
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  return { ...state, refresh };
}

/**
 * Après connexion : envoie le bilan fait sur cet appareil au serveur (calcul du
 * plan côté serveur), puis efface les réponses de santé du stockage local.
 */
export async function syncLocalPlan(): Promise<{ firstSave: boolean } | null> {
  const local = loadOnboarding();
  if (!supabase || !local.completed) return null;
  const res = await callFunction<{ firstSave: boolean }>("save-plan", { answers: local.answers, adjustments: loadAdjustments() });
  resetOnboarding();
  return res;
}

export interface MyPlan {
  answers: Answers;
  adjustments: PlanAdjustments;
  plan: Plan;
}

/** Plan de l'utilisatrice : depuis le serveur si connectée, sinon depuis l'appareil (aperçu). */
export async function loadMyPlan(): Promise<MyPlan | null> {
  if (supabase) {
    const { data: session } = await supabase.auth.getSession();
    if (session.session) {
      const [{ data: a }, { data: p }] = await Promise.all([
        supabase.from("onboarding_answers").select("answers").maybeSingle(),
        supabase.from("plans").select("ajustements").maybeSingle(),
      ]);
      if (a?.answers) {
        const answers = { ...emptyAnswers, ...(a.answers as Answers) };
        const adjustments = (p?.ajustements ?? {}) as PlanAdjustments;
        return { answers, adjustments, plan: computePlan(answers, adjustments) };
      }
    }
  }
  const local = loadOnboarding();
  if (local.completed && local.answers.tailleCm && local.answers.poidsKg) {
    const adjustments = loadAdjustments();
    return { answers: local.answers, adjustments, plan: computePlan(local.answers, adjustments) };
  }
  return null;
}

/** Enregistre des ajustements (serveur si connectée, sinon appareil). */
export async function saveMyAdjustments(adjustments: PlanAdjustments): Promise<void> {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      await callFunction("save-plan", { adjustments });
      return;
    }
  }
  const { saveAdjustments } = await import("./storage");
  saveAdjustments(adjustments);
}

export { backendReady };
