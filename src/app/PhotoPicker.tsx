import type { ReactNode } from "react";

/**
 * Bouton qui ouvre l'appareil photo ou la photothèque (le téléphone propose les deux).
 * C'est un <label> : le choix de fichier reste déclenché par un vrai geste (exigé par iOS).
 */
export function PhotoPicker({ onPick, className = "", children, label }: { onPick: (f: File) => void; className?: string; children: ReactNode; label?: string }) {
  return (
    <label className={`cursor-pointer ${className}`} aria-label={label}>
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onPick(f);
        }}
      />
      {children}
    </label>
  );
}
