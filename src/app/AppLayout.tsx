import { useEffect } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Dumbbell, Home, LineChart, UtensilsCrossed } from "lucide-react";
import { Loading } from "../components/Loading";
import { useAppData } from "./AppData";
import { ErrorNote } from "./ui";

const TABS = [
  { to: "/app", end: true, icon: Home, label: "Aujourd'hui" },
  { to: "/app/assiette", icon: UtensilsCrossed, label: "Assiette" },
  { to: "/app/seances", icon: Dumbbell, label: "Séances" },
  { to: "/app/suivi", icon: LineChart, label: "Suivi" },
];

export const THEME_KEY = "hormyx.theme";

/** Mode sombre, uniquement dans l'app (la landing reste claire). */
export function useAppTheme() {
  useEffect(() => {
    const apply = () => document.documentElement.classList.toggle("dark", localStorage.getItem(THEME_KEY) === "sombre");
    apply();
    window.addEventListener("hormyx:theme", apply);
    return () => {
      window.removeEventListener("hormyx:theme", apply);
      document.documentElement.classList.remove("dark");
    };
  }, []);
}

export function TabLayout() {
  const { loading, error, plan } = useAppData();
  if (loading) return <Loading />;
  return (
    <div className="min-h-dvh bg-cream">
      <main className="mx-auto max-w-md px-5 pb-32">
        {error && (
          <div className="pt-4">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        {plan ? <Outlet /> : <p className="pt-10 text-center text-muted">Votre plan est introuvable.</p>}
      </main>
      <nav
        aria-label="Navigation de l'app"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
      >
        <ul className="mx-auto flex max-w-md justify-around px-2">
          {TABS.map((t) => (
            <li key={t.to} className="flex-1">
              <NavLink
                to={t.to}
                end={t.end}
                className={({ isActive }) =>
                  `flex min-h-16 flex-col items-center justify-center gap-1 text-[12px] font-bold ${isActive ? "text-cta" : "text-muted"}`
                }
              >
                <t.icon size={23} strokeWidth={2.1} />
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function AppShell() {
  useAppTheme();
  return <Outlet />;
}
