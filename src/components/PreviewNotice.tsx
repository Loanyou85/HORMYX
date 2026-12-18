/** Indique qu'un écran est une préversion (branchement prévu à l'étape 2). */
export function PreviewNotice({ children }: { children: React.ReactNode }) {
  return (
    <p role="note" className="rounded-2xl border border-dashed border-cta/40 bg-blush px-4 py-3 text-[14px] font-medium text-[#8d1155] dark:text-ink">
      {children}
    </p>
  );
}
