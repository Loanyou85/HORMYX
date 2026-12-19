import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { UserRound, X } from "lucide-react";

export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 pt-[max(1rem,env(safe-area-inset-top))]">
      <div>
        {subtitle && <p className="text-[14px] font-semibold first-letter:uppercase text-muted">{subtitle}</p>}
        <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.01em]">{title}</h1>
      </div>
      {action ?? (
        <Link to="/app/profil" aria-label="Mon profil" className="grid size-12 shrink-0 place-items-center rounded-full bg-surface shadow-soft">
          <UserRound size={22} />
        </Link>
      )}
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[20px] bg-surface p-5 shadow-soft ${className}`}>{children}</section>;
}

/**
 * Panneau qui monte du bas de l'écran. Rendu dans <body> : sinon l'animation
 * d'entrée de la page (transform) le ferait passer sous la barre d'onglets.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // L'arrière-plan devient inactif (ni clic, ni lecteur d'écran) tant que le panneau est ouvert.
    const root = document.getElementById("root");
    root?.setAttribute("inert", "");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      root?.removeAttribute("inert");
    };
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#2B1A2E]/40 sm:items-center" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div
        className="animate-fade-up max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} className="grid size-12 place-items-center rounded-full hover:bg-blush" aria-label="Fermer">
            <X size={22} />
          </button>
        </div>
        <div className="mt-3">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Échelle de 1 à 5, sobre (pas d'émojis). */
export function Scale({
  label,
  icon,
  low,
  high,
  value,
  onChange,
}: {
  label: string;
  icon: ReactNode;
  low: string;
  high: string;
  value: number | null;
  onChange: (v: number) => void;
}) {
  return (
    <fieldset>
      <legend className="flex items-center gap-2 text-[16px] font-bold">
        <span className="text-cta">{icon}</span>
        {label}
      </legend>
      <div className="mt-2 grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${label} : ${n} sur 5`}
            onClick={() => onChange(n)}
            className={`h-12 rounded-[14px] text-[16px] font-bold transition-colors ${
              value === n ? "bg-cta text-white" : value !== null && n < value ? "bg-blush text-cta" : "bg-cream text-muted"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[13px] font-medium text-muted">
        <span>{low}</span>
        <span>{high}</span>
      </div>
    </fieldset>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-2xl bg-blush px-4 py-3 text-[15px] font-semibold text-[#8d1155]">
      {children}
    </p>
  );
}
