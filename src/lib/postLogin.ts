import { isSubscriber, syncLocalPlan } from "./access";

/** Après connexion : enregistre le bilan local éventuel, puis oriente vers l'app ou le paiement. */
export async function destinationAfterLogin(): Promise<string> {
  await syncLocalPlan().catch(() => null);
  return (await isSubscriber()) ? "/app" : "/plan";
}
