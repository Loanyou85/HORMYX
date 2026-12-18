export function Loading({ label = "Chargement…" }: { label?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-cream" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4">
        <span className="size-10 animate-spin rounded-full border-4 border-blush border-t-cta" />
        <p className="text-[16px] font-semibold text-muted">{label}</p>
      </div>
    </div>
  );
}
