import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import Landing from "./pages/Landing";
import { CookieBanner } from "./components/CookieBanner";

// Le tunnel est chargé à la demande : la landing reste légère (< 2 s sur mobile).
const Onboarding = lazy(() => import("./onboarding/Onboarding"));
const PlanGate = lazy(() => import("./pages/PlanGate"));
const Merci = lazy(() => import("./pages/Merci"));
const Login = lazy(() => import("./pages/Login"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const AppDataProvider = lazy(() => import("./app/AppData").then((m) => ({ default: m.AppDataProvider })));
const AppShell = lazy(() => import("./app/AppLayout").then((m) => ({ default: m.AppShell })));
const TabLayout = lazy(() => import("./app/AppLayout").then((m) => ({ default: m.TabLayout })));
const Today = lazy(() => import("./app/pages/Today"));
const Plate = lazy(() => import("./app/pages/Plate"));
const Sessions = lazy(() => import("./app/pages/Sessions"));
const Checkin = lazy(() => import("./app/pages/Checkin"));
const Profile = lazy(() => import("./app/pages/Profile"));
const Player = lazy(() => import("./app/pages/Player"));
const ExerciseSheet = import.meta.env.DEV ? lazy(() => import("./app/dev/ExerciseSheet")) : null;
const RequireSubscriber = lazy(() => import("./components/RequireSubscriber").then((m) => ({ default: m.RequireSubscriber })));
const Legal = lazy(() => import("./pages/Legal"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const Admin = lazy(() => import("./pages/Admin"));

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
                <AppDataProvider>
                  <AppShell />
                </AppDataProvider>
              </RequireSubscriber>
            }
          >
            <Route element={<TabLayout />}>
              <Route index element={<Today />} />
              <Route path="assiette" element={<Plate />} />
              <Route path="seances" element={<Sessions />} />
              <Route path="suivi" element={<Checkin />} />
              <Route path="profil" element={<Profile />} />
            </Route>
            {/* Lecteur de séance : plein écran, sans barre d'onglets */}
            <Route path="seance" element={<Player />} />
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Route>
          <Route path="/legal/:page" element={<Legal />} />
          <Route path="/desabonnement" element={<Unsubscribe />} />
          <Route path="/admin" element={<Admin />} />
          {ExerciseSheet && <Route path="/dev/exercices" element={<ExerciseSheet />} />}
          <Route path="/cookies" element={<Navigate to="/legal/cookies" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <CookieBanner />
      <Analytics />
    </BrowserRouter>
  );
}
