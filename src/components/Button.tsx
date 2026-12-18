import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

const base =
  "inline-flex h-14 items-center justify-center gap-3 rounded-full px-7 text-[17px] font-bold transition-[transform,filter,background-color] active:scale-[.98] disabled:pointer-events-none disabled:opacity-45 disabled:shadow-none";
const variants = {
  primary: "bg-cta-gradient text-white shadow-glow hover:brightness-[1.06]",
  ghost: "bg-transparent text-ink hover:bg-blush",
  soft: "bg-blush text-cta hover:brightness-95",
  outline: "border border-line bg-surface text-ink hover:bg-cream",
};

type Variant = keyof typeof variants;

/** Rond blanc avec flèche, à droite du libellé (boutons d'action principaux). */
export function ArrowBubble({ className = "" }: { className?: string }) {
  return (
    <span className={`grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#D81B7F] ${className}`} aria-hidden="true">
      <ArrowRight size={20} strokeWidth={2.5} />
    </span>
  );
}

const cls = (variant: Variant, block?: boolean, arrow?: boolean, className = "") =>
  `${base} ${variants[variant]} ${block ? "w-full" : ""} ${arrow ? "pr-2 pl-7" : ""} ${className}`;

export function Button({
  variant = "primary",
  block,
  arrow,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; block?: boolean; arrow?: boolean }) {
  return (
    <button className={cls(variant, block, arrow, className)} {...rest}>
      {arrow ? <span className="flex-1 text-center">{children}</span> : children}
      {arrow && <ArrowBubble />}
    </button>
  );
}

export function ButtonLink({
  to,
  children,
  variant = "primary",
  block,
  arrow,
  className = "",
  onClick,
}: {
  to: string;
  children: ReactNode;
  variant?: Variant;
  block?: boolean;
  arrow?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <Link to={to} onClick={onClick} className={cls(variant, block, arrow, className)}>
      {arrow ? <span className={block ? "flex-1 text-center" : ""}>{children}</span> : children}
      {arrow && <ArrowBubble />}
    </Link>
  );
}
