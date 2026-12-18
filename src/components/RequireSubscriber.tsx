import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { backendReady, useAccess } from "../lib/access";
import { Loading } from "./Loading";

/**
 * Bloque l'app tant que l'abonnement n'est pas active / trialing.
 * Protection d'interface uniquement : les données restent protégées côté
 * serveur par la RLS et les Edge Functions.
 */
export function RequireSubscriber({ children }: { children: ReactNode }) {
  const { loading, subscriber, session } = useAccess();
  if (loading) return <Loading />;
  if (backendReady && !session) return <Navigate to="/connexion" replace />;
  if (!subscriber) return <Navigate to="/plan" replace />;
  return <>{children}</>;
}
