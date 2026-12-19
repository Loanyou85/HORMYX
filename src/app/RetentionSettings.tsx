/**
 * Profil : rappel quotidien (notification ou email), emails d'accompagnement,
 * et écran « Avant de partir » (pause d'un mois, sans bloquer la résiliation).
 */
import { useEffect, useState } from "react";
import { Bell, Mail, PauseCircle } from "lucide-react";
import { Button } from "../components/Button";
import { backendReady } from "../lib/access";
import { callFunction } from "../lib/supabase";
import { loadPrefs, savePrefs, DEFAULT_PREFS, type Prefs } from "./prefs";
import { disablePush, enablePush, pushStatus, syncPush, type PushStatus } from "./push";
import { Card, ErrorNote, Sheet } from "./ui";

const rowCls = "flex min-h-14 w-full items-center gap-3 px-1 text-left text-[16px] font-semibold";

function Switch({ on }: { on: boolean }) {
  return (
    <span className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? "bg-cta" : "bg-line"}`} aria-hidden="true">
      <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
    </span>
  );
}

const PUSH_NOTE: Record<PushStatus, string> = {
  active: "Notifications activées sur cet appareil.",
  off: "Sans notifications, le rappel vous arrive par email.",
  denied: "Notifications bloquées dans les réglages de votre navigateur : le rappel vous arrive par email.",
  ios_install:
    "Sur iPhone, les notifications fonctionnent une fois HORMYX ajouté à l'écran d'accueil (bouton Partager, puis « Sur l'écran d'accueil »). En attendant, le rappel vous arrive par email.",
  unsupported: "Ce navigateur ne gère pas les notifications : le rappel vous arrive par email.",
  not_configured: "Le rappel vous arrive par email.",
};

export function RemindersCard() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [push, setPush] = useState<PushStatus>("not_configured");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    void Promise.all([loadPrefs(), pushStatus().catch(() => "unsupported" as const)]).then(([p, s]) => {
      setPrefs(p);
      setPush(s);
      setLoaded(true);
    });
    void syncPush();
  }, []);

  const update = async (patch: Partial<Prefs>, message: string) => {
    const before = prefs;
    setPrefs({ ...prefs, ...patch });
    setError("");
    setSaved("");
    try {
      await savePrefs(patch);
      setSaved(message);
    } catch (e) {
      setPrefs(before);
      setError(e instanceof Error ? e.message : "Enregistrement impossible");
    }
  };

  const toggleReminder = async () => {
    const next = !prefs.rappels_actives;
    // La demande d'autorisation doit suivre directement le geste de l'utilisatrice.
    if (next && push === "off") {
      setPush(await enablePush().catch(() => "off" as const));
    }
    await update({ rappels_actives: next }, next ? "Rappel activé." : "Rappel désactivé.");
  };

  const activatePush = async () => {
    setBusy(true);
    setError("");
    try {
      setPush(await enablePush());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Activation impossible");
    } finally {
      setBusy(false);
    }
  };

  const deactivatePush = async () => {
    setBusy(true);
    try {
      await disablePush();
      setPush(await pushStatus());
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mt-4 py-2">
      <h2 className="px-1 pt-2 text-[13px] font-bold uppercase tracking-[0.1em] text-cta">Rappels & emails</h2>
      <button type="button" role="switch" aria-checked={prefs.rappels_actives} disabled={!loaded} onClick={toggleReminder} className={rowCls}>
        <Bell size={20} className="text-cta" />
        <span className="flex-1">Rappel quotidien</span>
        <Switch on={prefs.rappels_actives} />
      </button>
      <p className="-mt-2 pb-2 pl-9 text-[14px] text-muted">Un seul petit message, seulement si vous n'avez encore rien noté ce jour-là.</p>

      {prefs.rappels_actives && (
        <div className="space-y-3 pb-3 pl-9">
          <label className="flex items-center justify-between gap-3 text-[16px] font-semibold">
            <span>Heure du rappel</span>
            <input
              type="time"
              step={900}
              value={prefs.rappel_heure}
              onChange={(e) => setPrefs({ ...prefs, rappel_heure: e.target.value })}
              onBlur={(e) => e.target.value && void update({ rappel_heure: e.target.value }, `Rappel à ${e.target.value.replace(":", " h ")}.`)}
              className="h-12 rounded-[14px] border-2 border-line bg-surface px-3 text-[17px] outline-none focus:border-cta"
            />
          </label>
          <p className="text-[14px] leading-snug text-muted">{PUSH_NOTE[push]}</p>
          {push === "off" && (
            <Button variant="soft" block disabled={busy} onClick={activatePush}>
              Recevoir le rappel en notification
            </Button>
          )}
          {push === "active" && (
            <button type="button" disabled={busy} onClick={deactivatePush} className="min-h-12 text-[15px] font-semibold text-muted underline underline-offset-4">
              Désactiver les notifications sur cet appareil
            </button>
          )}
        </div>
      )}

      <hr className="border-line" />
      <button
        type="button"
        role="switch"
        aria-checked={prefs.emails_accompagnement}
        disabled={!loaded}
        onClick={() =>
          update(
            { emails_accompagnement: !prefs.emails_accompagnement },
            prefs.emails_accompagnement ? "Vous ne recevrez plus ces emails." : "Emails d'accompagnement activés.",
          )
        }
        className={rowCls}
      >
        <Mail size={20} className="text-cta" />
        <span className="flex-1">Emails d'accompagnement</span>
        <Switch on={prefs.emails_accompagnement} />
      </button>
      <p className="-mt-2 pb-3 pl-9 text-[14px] text-muted">Conseils des premiers jours et bilan du dimanche.</p>

      <div aria-live="polite" className="px-1">
        {saved && <p className="pb-3 text-[15px] font-semibold text-[#1f6e4c] dark:text-[#8fd9b6]">{saved}</p>}
        {error && (
          <div className="pb-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </div>
    </Card>
  );
}

const frDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

/** « Avant de partir » : proposer une pause d'un mois, sans jamais empêcher la résiliation. */
export function LeaveSheet({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState<"" | "pause" | "cancel">("");
  const [error, setError] = useState("");
  const [paused, setPaused] = useState<{ until: string } | null>(null);

  const pause = async () => {
    setError("");
    if (!backendReady) {
      setError("Aperçu : la pause sera disponible une fois le paiement branché.");
      return;
    }
    setBusy("pause");
    try {
      const r = await callFunction<{ resumesAt: string | null }>("pause-subscription", { action: "pause" });
      setPaused({ until: r.resumesAt ?? "" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pause impossible pour le moment");
    } finally {
      setBusy("");
    }
  };

  const cancel = async () => {
    setError("");
    if (!backendReady) {
      setError("Aperçu : la résiliation s'ouvrira sur Stripe une fois le paiement branché.");
      return;
    }
    setBusy("cancel");
    try {
      const { url } = await callFunction<{ url: string }>("create-portal-session", { flow: "cancel" });
      window.location.assign(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Résiliation indisponible pour le moment");
      setBusy("");
    }
  };

  if (paused) {
    return (
      <Sheet title="C'est noté" onClose={() => window.location.assign("/app")}>
        <div className="space-y-4 text-[16px] leading-relaxed">
          <p>
            Votre abonnement est en pause{paused.until ? ` jusqu'au ${frDate(paused.until)}` : ""}. Aucun prélèvement d'ici là, et vos données restent là.
          </p>
          <p className="text-muted">Vous pourrez reprendre plus tôt à tout moment.</p>
          <Button block onClick={() => window.location.assign("/app")}>
            Compris
          </Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="Avant de partir" onClose={onClose}>
      <div className="space-y-4 text-[16px] leading-relaxed">
        <p>Besoin de souffler ? Vous pouvez mettre votre abonnement en pause pendant un mois.</p>
        <ul className="space-y-2">
          {["Aucun prélèvement pendant la pause.", "Vos progrès, votre plan et vos notes sont conservés.", "Reprise automatique au bout d'un mois, ou plus tôt si vous le souhaitez."].map(
            (t) => (
              <li key={t} className="flex gap-2">
                <PauseCircle size={20} className="mt-0.5 shrink-0 text-cta" aria-hidden="true" />
                <span>{t}</span>
              </li>
            ),
          )}
        </ul>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Button block disabled={busy !== ""} onClick={pause}>
          {busy === "pause" ? "Mise en pause…" : "Faire une pause d'un mois"}
        </Button>
        <Button variant="soft" block onClick={onClose}>
          Garder mon abonnement
        </Button>
        <button
          type="button"
          disabled={busy !== ""}
          onClick={cancel}
          className="min-h-12 w-full text-[16px] font-semibold text-muted underline underline-offset-4"
        >
          {busy === "cancel" ? "Ouverture…" : "Continuer vers la résiliation"}
        </button>
      </div>
    </Sheet>
  );
}
