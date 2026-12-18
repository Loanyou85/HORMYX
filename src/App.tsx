import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import Landing from "./pages/Landing";
import { CookieBanner } from "./components/CookieBanner";

// Le tunnel est chargé à la demande : la landing reste légère (< 2 s sur mobile).
const Onboarding = lazy(() => import("./onboarding/Onboarding"));
const PlanReveal = lazy(() => import("./pages/PlanReveal"));
const Account = lazy(() => import("./pages/Account"));
const Paywall = lazy(() => import("./pages/Paywall"));
const Legal = lazy(() => import("./pages/Legal"));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/bilan" element={<Onboarding />} />
          <Route path="/plan" element={<PlanReveal />} />
          <Route path="/compte" element={<Account />} />
          <Route path="/connexion" element={<Account mode="login" />} />
          <Route path="/abonnement" element={<Paywall />} />
          <Route path="/legal/:page" element={<Legal />} />
          <Route path="/cookies" element={<Navigate to="/legal/cookies" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <CookieBanner />
    </BrowserRouter>
  );
}
