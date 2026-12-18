/** Capture de l'invitation d'installation (Chrome n'émet l'événement qu'une fois). */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __hxInstall?: BeforeInstallPromptEvent | null;
  }
}

export function captureInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    window.__hxInstall = e as BeforeInstallPromptEvent;
  });
}
