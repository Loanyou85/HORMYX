import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, CreditCard, DoorOpen, Download, FileText, LogOut, Moon, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button } from "../../components/Button";
import { DISCLAIMER } from "../../config";
import { backendReady, setPreviewUnlocked } from "../../lib/access";
import { resetOnboarding } from "../../lib/storage";
import { callFunction, supabase } from "../../lib/supabase";
import { THEME_KEY } from "../AppLayout";
import { useAppData } from "../AppData";
import { clearLocalAppData } from "../repo";
import { clearCoachHistory } from "../coach";
import { track } from "../../lib/analytics";
import { clearLocalPrefs } from "../prefs";
import { disablePush } from "../push";
import { LeaveSheet, RemindersCard } from "../RetentionSettings";
import { Card, ErrorNote, PageHeader, Sheet } from "../ui";

const rowCls = "flex min-h-14 w-full items-center gap-3 px-1 text-left text-[16px] font-semibold";

function DeleteAccount({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirmDelete = async () => {
    setBusy(true);
    setError("");
    try {
      if (backendReady) {
        await callFunction<{ deleted: boolean }>("delete-account", { confirm: "SUPPRIMER" });
        await supabase!.auth.signOut().catch(() => undefined);
      } else {
        setPreviewUnlocked(false);
        resetOnboarding();
      }
      clearLocalAppData();
      clearCoachHistory();
      clearLocalPrefs();
      localStorage.removeItem(THEME_KEY);
      navigate("/?compte=supprime", { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Suppression impossible");
      setBusy(false);
    }
  };

  return (
    <Sheet title="Supprimer mon compte" onClose={onClose}>
      <div className="space-y-4 text-[16px] leading-relaxed">
        <p>Cette action est définitive. Elle :</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>résilie immédiatement votre abonnement (plus aucun prélèvement) ;</li>
          <li>efface votre bilan, votre plan, vos séances, check-ins et repas.</li>
        </ul>
        <p className="text-[15px] text-muted">Les factures restent conservées chez notre prestataire de paiement, comme la loi l'exige.</p>
        <div>
          <label htmlFor="confirm-delete" className="font-bold">
            Tapez SUPPRIMER pour confirmer
          </label>
          <input
            id="confirm-delete"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            className="mt-2 h-14 w-full rounded-[16px] border-2 border-line bg-surface px-4 text-[17px] outline-none focus:border-cta"
          />
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button
          type="button"
          onClick={confirmDelete}
          disabled={typed.trim().toUpperCase() !== "SUPPRIMER" || busy}
          className="min-h-14 w-full rounded-full bg-[#b3261e] px-6 text-[17px] font-bold text-white disabled:opacity-40"
        >
          {busy ? "Suppression…" : "Supprimer définitivement"}
        </button>
        <Button variant="ghost" block onClick={onClose}>
          Annuler
        </Button>
      </div>
    </Sheet>
  );
}

export default function Profile() {
  const d = useAppData();
  const navigate = useNavigate();
  const { answers, plan } = d.plan!;
  const [email, setEmail] = useState("");
  const [dark, setDark] = useState(() => localStorage.getItem(THEME_KEY) === "sombre");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [params, setParams] = useSearchParams();
  const cancelled = params.get("resiliation") === "1";

  useEffect(() => {
    if (supabase) void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);

  // Retour du portail Stripe après une résiliation
  useEffect(() => {
    if (!cancelled) return;
    const key = "hormyx.evt.resiliation";
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      track("subscription_cancelled");
    }
  }, [cancelled]);

  const exportData = async () => {
    setNotice("");
    try {
      const { exportMyData } = await import("../exportData");
      const file = await exportMyData();
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Export impossible");
    }
  };

  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    localStorage.setItem(THEME_KEY, next ? "sombre" : "clair");
    window.dispatchEvent(new Event("hormyx:theme"));
  };

  const openPortal = async () => {
    setNotice("");
    if (!backendReady) {
      setNotice("Aperçu : la gestion de l'abonnement s'ouvrira sur Stripe une fois le site branché.");
      return;
    }
    try {
      const { url } = await callFunction<{ url: string }>("create-portal-session", {});
      window.location.assign(url);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Portail indisponible");
    }
  };

  const signOut = async () => {
    // Les rappels ne doivent plus arriver sur cet appareil une fois déconnectée.
    await disablePush().catch(() => undefined);
    if (supabase) await supabase.auth.signOut();
    else setPreviewUnlocked(false);
    clearCoachHistory();
    navigate("/", { replace: true });
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={answers.prenom || "Mon profil"}
        subtitle={email || ""}
        action={
          <Link to="/app" aria-label="Retour" className="grid size-12 shrink-0 place-items-center rounded-full bg-surface shadow-soft">
            <ChevronLeft size={22} />
          </Link>
        }
      />

      <Card className="mt-4">
        <p className="text-[13px] font-bold uppercase tracking-[0.1em] text-cta">Mon profil HORMYX</p>
        <p className="mt-1 text-[19px] font-extrabold">{plan.profil.nom}</p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            [`${plan.proteinesJour} g`, "protéines / jour"],
            [`${plan.seancesSemaine}`, "séances / sem."],
            [`${plan.dureeSeance} min`, "par séance"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-[14px] bg-cream px-1 py-3">
              <dt className="sr-only">{l}</dt>
              <dd className="text-[18px] font-extrabold">{v}</dd>
              <dd className="text-[12px] font-semibold text-muted">{l}</dd>
            </div>
          ))}
        </dl>
        <Link to="/plan" className={`${rowCls} mt-2 text-cta`}>
          <SlidersHorizontal size={20} /> <span className="flex-1">Voir ou ajuster mon plan</span> <ChevronRight size={20} />
        </Link>
      </Card>

      {cancelled && (
        <Card className="mt-4 border-2 border-line">
          <p className="text-[17px] font-bold">Votre résiliation est enregistrée.</p>
          <p className="mt-1 text-[15px] leading-relaxed text-muted">
            Vous gardez l'accès jusqu'à la fin de la période déjà payée. Merci d'avoir pris ce temps pour vous, et à bientôt peut-être.
          </p>
          <button type="button" onClick={() => setParams({}, { replace: true })} className="mt-2 min-h-12 text-[15px] font-semibold text-cta">
            Fermer
          </button>
        </Card>
      )}

      <RemindersCard />

      <Card className="mt-4 py-2">
        <button type="button" role="switch" aria-checked={dark} onClick={toggleDark} className={rowCls}>
          <Moon size={20} className="text-cta" />
          <span className="flex-1">Mode sombre</span>
          <span className={`relative h-8 w-14 rounded-full transition-colors ${dark ? "bg-cta" : "bg-line"}`}>
            <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${dark ? "left-7" : "left-1"}`} />
          </span>
        </button>
        <hr className="border-line" />
        <button type="button" onClick={openPortal} className={rowCls}>
          <CreditCard size={20} className="text-cta" />
          <span className="flex-1">Gérer mon abonnement</span>
          <ChevronRight size={20} className="text-muted" />
        </button>
        <p className="-mt-2 pb-2 pl-9 text-[14px] text-muted">Moyen de paiement, factures.</p>
        <hr className="border-line" />
        <button type="button" onClick={() => setLeaving(true)} className={rowCls}>
          <DoorOpen size={20} className="text-cta" />
          <span className="flex-1">Résilier mon abonnement</span>
          <ChevronRight size={20} className="text-muted" />
        </button>
        <hr className="border-line" />
        <button type="button" onClick={signOut} className={rowCls}>
          <LogOut size={20} className="text-cta" />
          <span className="flex-1">Se déconnecter</span>
        </button>
      </Card>
      {notice && (
        <div className="mt-3">
          <ErrorNote>{notice}</ErrorNote>
        </div>
      )}

      <Card className="mt-4 py-2">
        {[
          ["/legal/cgv", "Conditions générales de vente"],
          ["/legal/confidentialite", "Confidentialité"],
          ["/legal/donnees-de-sante", "Mes données de santé"],
          ["/legal/contact", "Contact"],
        ].map(([to, label]) => (
          <Link key={to} to={to} className={rowCls}>
            <FileText size={20} className="text-muted" />
            <span className="flex-1">{label}</span>
            <ChevronRight size={20} className="text-muted" />
          </Link>
        ))}
        <hr className="border-line" />
        <button type="button" onClick={exportData} className={rowCls}>
          <Download size={20} className="text-muted" />
          <span className="flex-1">Exporter mes données</span>
        </button>
        <hr className="border-line" />
        <button type="button" onClick={() => setDeleting(true)} className={`${rowCls} text-[#b3261e] dark:text-[#ff8a80]`}>
          <Trash2 size={20} />
          <span className="flex-1">Supprimer mon compte</span>
        </button>
      </Card>

      <p className="mt-6 text-center text-[13px] leading-relaxed text-muted">{DISCLAIMER}</p>
      {deleting && <DeleteAccount onClose={() => setDeleting(false)} />}
      {leaving && <LeaveSheet onClose={() => setLeaving(false)} />}
    </div>
  );
}
