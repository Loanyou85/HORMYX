import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { DISCLAIMER, SOCIAL } from "../config";
import { reopenConsent } from "../lib/consent";

export function Footer() {
  const links = [
    { to: "/legal/mentions-legales", label: "Mentions légales" },
    { to: "/legal/cgv", label: "CGV" },
    { to: "/legal/confidentialite", label: "Politique de confidentialité" },
    { to: "/legal/donnees-de-sante", label: "Politique données de santé" },
    { to: "/legal/contact", label: "Contact" },
  ];
  const linkCls = "inline-flex min-h-12 items-center text-[15px] text-muted hover:text-ink";
  return (
    <footer className="border-t border-line bg-bg pb-10 pt-12">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Logo />
        <p className="mt-5 max-w-xl rounded-2xl bg-peach px-4 py-3 text-[15px] font-medium">{DISCLAIMER}</p>
        <nav aria-label="Liens légaux" className="mt-6 grid grid-cols-1 gap-x-8 sm:grid-cols-3">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className={linkCls}>
              {l.label}
            </Link>
          ))}
          <button type="button" onClick={reopenConsent} className={`${linkCls} text-left`}>
            Cookies
          </button>
          {SOCIAL.instagram && (
            <a href={SOCIAL.instagram} className={linkCls} rel="noopener" target="_blank">
              Instagram
            </a>
          )}
          {SOCIAL.tiktok && (
            <a href={SOCIAL.tiktok} className={linkCls} rel="noopener" target="_blank">
              TikTok
            </a>
          )}
        </nav>
        <p className="mt-6 text-[14px] text-muted">© {new Date().getFullYear()} HORMYX</p>
      </div>
    </footer>
  );
}
