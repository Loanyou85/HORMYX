import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import Landing from "./pages/Landing";
import { CookieBanner } from "./components/CookieBanner";

// Le tunnel est chargé à la demande : la landing reste légère (< 2 s sur mobile).
const Onboarding = lazy(() => import("./onboarding/Onboarding"));
const PlanGate = lazy(() => import("./pages/PlanGate"));
const Merci = lazy(() => import("./pages/Merci"));
const Login = lazy(() => import("./pages/Login"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const AppHome = lazy(() => import("./pages/AppHome"));
const ExerciseSheet = import.meta.env.DEV ? lazy(() => import("./app/dev/ExerciseSheet")) : null;
const RequireSubscriber = lazy(() => import("./components/RequireSubscriber").then((m) => ({ default: m.RequireSubscriber })));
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
          {/* Fin du questionnaire : paiement pour débloquer le verdict et le plan */}
          <Route path="/plan" element={<PlanGate />} />
          <Route path="/abonnement" element={<Navigate to="/plan" replace />} />
          <Route path="/compte" element={<Navigate to="/plan" replace />} />
          <Route path="/merci" element={<Merci />} />
          <Route path="/connexion" element={<Login />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route
            path="/app"
            element={
              <RequireSubscriber>
                <AppHome />
              </RequireSubscriber>
            }
          />
          <Route path="/legal/:page" element={<Legal />} />
          {ExerciseSheet && <Route path="/dev/exercices" element={<ExerciseSheet />} />}
          <Route path="/cookies" element={<Navigate to="/legal/cookies" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <CookieBanner />
    </BrowserRouter>
  );
}
