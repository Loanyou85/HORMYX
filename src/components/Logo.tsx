import { Link } from "react-router-dom";

/** Logo fourni (public/logo.png, réduit en logo-96.png pour la vitesse) + wordmark HORMYX en Unbounded. */
export function Logo({ size = 36, to = "/" }: { size?: number; to?: string }) {
  return (
    <Link to={to} className="inline-flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label="HORMYX, accueil">
      <img
        src="/logo-96.png"
        decoding="async"
        alt=""
        width={size}
        height={size}
        className="rounded-[22%] shadow-[0_0_0_1px_rgb(43_26_46/0.06)]"
      />
      <span className="wordmark text-[16px] leading-none text-ink sm:text-[19px]">Hormyx</span>
    </Link>
  );
}
