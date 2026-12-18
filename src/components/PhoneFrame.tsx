import type { ReactNode } from "react";

/** Maquette de téléphone pour présenter les écrans de l'app sur la landing. */
export function PhoneFrame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`relative mx-auto w-[272px] text-left rounded-[44px] bg-[#1d141f] p-[9px] shadow-[0_30px_60px_-20px_rgb(43_26_46/0.35)] ${className}`}
      aria-hidden="true"
    >
      <div className="relative h-[556px] overflow-hidden rounded-[36px] bg-white text-[#2B1A2E]">
        <div className="absolute left-1/2 top-2.5 z-10 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-[#1d141f]" />
        <div className="h-full pt-10">{children}</div>
      </div>
    </div>
  );
}
