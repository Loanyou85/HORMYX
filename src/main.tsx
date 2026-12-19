import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initAnalytics } from "./lib/analytics";
import { captureInstallPrompt } from "./app/installEvent";
import { registerServiceWorker } from "./lib/sw";
// Polices auto-hébergées : pas d'appel à Google (RGPD) et chargement plus rapide sur mobile.
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "@fontsource/unbounded/latin-600.css";
import "./index.css";

initAnalytics();
captureInstallPrompt();
registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
