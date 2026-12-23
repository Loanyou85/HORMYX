/**
 * Conversion d'un abonnement Stripe en ligne de la table `subscriptions`.
 * Pur (aucun import Deno/npm) pour être testé avec Vitest.
 */

/** Sous-ensemble des champs Stripe utilisés (compatible anciennes et nouvelles versions d'API). */
export interface StripeSubscriptionLike {
  id: string;
  status: string;
  customer: string | { id: string };
  cancel_at_period_end: boolean;
  canceled_at: number | null;
  pause_collection?: { behavior: string } | null;
  current_period_end?: number;
  metadata?: Record<string, string>;
  items: { data: Array<{ price?: { id: string; product?: string | { id: string } | null } | null; current_period_end?: number }> };
}

export interface SubscriptionRow {
  id: string;
  user_id: string;
  stripe_customer_id: string;
  status: string;
  price_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  paused: boolean;
  canceled_at: string | null;
}

const iso = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

export const customerId = (c: StripeSubscriptionLike["customer"]) => (typeof c === "string" ? c : c.id);

export function subscriptionToRow(sub: StripeSubscriptionLike, userId: string): SubscriptionRow {
  const item = sub.items.data[0];
  return {
    id: sub.id,
    user_id: userId,
    stripe_customer_id: customerId(sub.customer),
    status: sub.status,
    price_id: item?.price?.id ?? null,
    // Depuis l'API 2025-03-31, la fin de période est portée par l'item.
    current_period_end: iso(item?.current_period_end ?? sub.current_period_end),
    cancel_at_period_end: sub.cancel_at_period_end,
    paused: Boolean(sub.pause_collection) || sub.status === "paused",
    canceled_at: iso(sub.canceled_at),
  };
}

/**
 * Le compte Stripe est partagé avec d'autres sites : seuls les abonnements au
 * produit HORMYX concernent cette base (quel que soit le prix, ancien ou nouveau).
 */
export function isForProduct(sub: Pick<StripeSubscriptionLike, "items">, productId: string): boolean {
  return sub.items.data.some((item) => {
    const product = item.price?.product;
    return (typeof product === "string" ? product : product?.id) === productId;
  });
}

export const ACTIVE_STATUSES = ["active", "trialing"];

export function grantsAccess(row: Pick<SubscriptionRow, "status" | "paused">): boolean {
  return ACTIVE_STATUSES.includes(row.status) && !row.paused;
}

/** Événements Stripe qui déclenchent une resynchronisation de l'abonnement. */
export const SUBSCRIPTION_EVENTS = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
]);

/** Une session Checkout ne peut ouvrir une session de connexion qu'une fois, et dans les 24 h. */
export function canClaimCheckout(session: { status: string | null; payment_status: string; created: number }, nowSec: number): boolean {
  const paid = session.payment_status === "paid" || session.payment_status === "no_payment_required";
  return session.status === "complete" && paid && nowSec - session.created < 24 * 3600;
}
