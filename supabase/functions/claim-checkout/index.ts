/**
 * Retour de Stripe Checkout (/merci?session_id=…) : vérifie le paiement,
 * crée le compte avec l'email saisi chez Stripe, active l'abonnement et
 * renvoie un jeton de connexion à usage unique. Aucune inscription à faire
 * avant ou après le paiement.
 *
 * Sécurité : l'id de session Checkout n'est connu que de l'acheteuse
 * (URL de retour). Il ne peut ouvrir une session qu'une seule fois, dans les 24 h.
 */
import { syncSubscription } from "../_shared/accounts.ts";
import { admin, stripe } from "../_shared/clients.ts";
import { diagnose, json, preflight } from "../_shared/http.ts";
import { canClaimCheckout } from "../_shared/stripe-sync.ts";

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const { sessionId } = await req.json().catch(() => ({}));
    if (typeof sessionId !== "string" || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return json(req, { error: "Session invalide" }, 400);

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!canClaimCheckout(session, Math.floor(Date.now() / 1000)) || !session.subscription) {
      return json(req, { status: "pending" }, 202);
    }

    const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
    const synced = await syncSubscription(subId);
    if (!synced) return json(req, { error: "Ce compte a été supprimé" }, 410);
    const { row, userId, created, email } = synced;
    await admin.from("checkout_consents").update({ user_id: userId }).eq("stripe_session_id", sessionId).is("user_id", null);

    // Une seule ouverture de session par paiement
    const { error: claimError } = await admin.from("checkout_claims").insert({ stripe_session_id: sessionId, user_id: userId });
    if (claimError) return json(req, { status: "already_claimed", email: maskEmail(email) });

    const { data: link, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (error || !link.properties?.hashed_token) throw error ?? new Error("Lien de connexion indisponible");

    return json(req, {
      status: "ok",
      created,
      active: ["active", "trialing"].includes(row.status),
      tokenHash: link.properties.hashed_token,
      value: (session.amount_total ?? 1299) / 100,
      currency: (session.currency ?? "eur").toUpperCase(),
    });
  } catch (e) {
    console.error("claim-checkout", diagnose(e), e);
    return json(req, { error: "Vérification du paiement impossible", code: diagnose(e) }, 500);
  }
});

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}${"•".repeat(Math.max(1, name.length - 2))}@${domain}`;
}
