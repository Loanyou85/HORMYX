/**
 * Écrans de l'app, utilisés comme visuels sur la landing.
 * Contenu illustratif (prénom et valeurs d'exemple), pas de témoignage.
 */
import { Camera, Dumbbell, HeartPulse, Home, LineChart, Mic, Send, Timer, UtensilsCrossed } from "lucide-react";
import { ProteinRing } from "../ProteinRing";

function TabBar({ active }: { active: number }) {
  const tabs = [
    { icon: Home, label: "Aujourd'hui" },
    { icon: UtensilsCrossed, label: "Assiette" },
    { icon: Dumbbell, label: "Séances" },
    { icon: LineChart, label: "Suivi" },
  ];
  return (
    <div className="absolute inset-x-0 bottom-0 flex justify-around border-t border-[#f1e4ea] bg-white px-2 pb-4 pt-2">
      {tabs.map((t, i) => (
        <div key={t.label} className={`flex flex-col items-center gap-0.5 text-[9px] font-semibold ${i === active ? "text-[#D81B7F]" : "text-[#7D6E7B]"}`}>
          <t.icon size={17} strokeWidth={2} />
          {t.label}
        </div>
      ))}
    </div>
  );
}

export function TodayScreen() {
  return (
    <div className="relative h-full px-4">
      <p className="text-[11px] font-semibold text-[#7D6E7B]">Jeudi · 12 jours actifs ce mois-ci</p>
      <p className="mt-0.5 text-[20px] font-extrabold">Bonjour Claire</p>
      <div className="mt-3 flex items-center gap-4 rounded-[18px] bg-[#FFF8F5] p-3.5">
        <ProteinRing value={68} max={95} size={92} stroke={10}>
          <span className="text-[19px] font-extrabold leading-none">68</span>
          <span className="text-[9px] font-semibold text-[#7D6E7B]">/ 95 g</span>
        </ProteinRing>
        <div>
          <p className="text-[12px] font-bold">Protéines du jour</p>
          <p className="mt-0.5 text-[11px] leading-snug text-[#7D6E7B]">Encore 27 g : un dîner avec œufs ou poisson suffit.</p>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {[
          { icon: Camera, t: "Scanner mon repas", s: "Photo de votre assiette" },
          { icon: Dumbbell, t: "Ma séance", s: "15 min · bas du corps" },
          { icon: HeartPulse, t: "Mon check-in", s: "10 secondes" },
        ].map((c) => (
          <div key={c.t} className="flex items-center gap-3 rounded-[16px] border border-[#f1e4ea] bg-white p-2.5 shadow-[0_4px_14px_-8px_rgb(43_26_46/.15)]">
            <span className="grid size-8 place-items-center rounded-full bg-[#FDEAF3] text-[#D81B7F]">
              <c.icon size={16} />
            </span>
            <div>
              <p className="text-[12px] font-bold leading-tight">{c.t}</p>
              <p className="text-[10px] text-[#7D6E7B]">{c.s}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-[16px] bg-[#FFF0E3] p-3">
        <p className="text-[10px] font-bold uppercase tracking-wide text-[#B8146B]">Conseil du jour</p>
        <p className="mt-0.5 text-[11px] leading-snug">Un yaourt grec à 16 h aide à arriver au dîner sans fringale.</p>
      </div>
      <TabBar active={0} />
    </div>
  );
}

export function ScanScreen() {
  return (
    <div className="relative h-full">
      <div className="mx-4 h-[210px] overflow-hidden rounded-[20px] bg-[radial-gradient(circle_at_50%_55%,#fff_0_38%,#f3ece7_39%_41%,#fbf6f2_42%)]">
        <div className="relative mx-auto mt-[42px] size-[128px] rounded-full bg-white shadow-[inset_0_0_0_8px_#f6efea]">
          <div className="absolute left-[22px] top-[30px] h-[38px] w-[56px] rotate-[-12deg] rounded-[14px] bg-[#e9a576]" />
          <div className="absolute right-[20px] top-[34px] size-[40px] rounded-full bg-[#7fb36a]" />
          <div className="absolute bottom-[22px] left-[34px] h-[30px] w-[62px] rounded-[14px] bg-[#f1d9a7]" />
        </div>
      </div>
      <div className="mx-4 -mt-6 rounded-[18px] bg-white p-3.5 shadow-[0_8px_24px_-8px_rgb(43_26_46/.2)]">
        <p className="text-[14px] font-extrabold">Saumon, quinoa, brocolis</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-[#FDEAF3] p-2">
            <p className="text-[9px] font-semibold text-[#7D6E7B]">Protéines (estim.)</p>
            <p className="text-[16px] font-extrabold text-[#D81B7F]">≈ 28 g</p>
          </div>
          <div className="rounded-xl bg-[#eef7f2] p-2">
            <p className="text-[9px] font-semibold text-[#7D6E7B]">Légumes</p>
            <p className="text-[16px] font-extrabold text-[#2f7d5d]">Oui</p>
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-snug">Objectif du repas atteint. Ajoutez une poignée d'amandes si vous avez faim plus tard.</p>
        <p className="mt-2 text-center text-[10px] font-semibold text-[#D81B7F]">Modifier à la main</p>
      </div>
      <TabBar active={1} />
    </div>
  );
}

export function WorkoutScreen() {
  return (
    <div className="relative h-full px-4">
      <p className="text-[11px] font-semibold text-[#7D6E7B]">Séance 2 · bas du corps</p>
      <p className="text-[18px] font-extrabold">Squat sur chaise</p>
      <div className="mt-3 grid h-[170px] place-items-center rounded-[20px] bg-[#FFF8F5]">
        <svg viewBox="0 0 120 120" className="h-[140px]" aria-hidden="true">
          <rect x="70" y="62" width="34" height="6" rx="3" fill="#e8dce2" />
          <rect x="98" y="62" width="6" height="40" rx="3" fill="#e8dce2" />
          <rect x="72" y="66" width="5" height="36" rx="2.5" fill="#e8dce2" />
          <circle cx="54" cy="26" r="9" fill="#FF8C2E" />
          <path d="M54 36 L58 62 L76 64 L70 98" stroke="#EE0F8C" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M55 44 L34 54" stroke="#FF5A5A" strokeWidth="7" strokeLinecap="round" />
        </svg>
      </div>
      <div className="mt-3 flex items-center justify-between rounded-[16px] bg-[#FDEAF3] px-4 py-3">
        <div>
          <p className="text-[22px] font-extrabold leading-none">3 × 12</p>
          <p className="text-[10px] text-[#7D6E7B]">répétitions</p>
        </div>
        <div className="flex items-center gap-1.5 text-[#D81B7F]">
          <Timer size={16} />
          <span className="text-[18px] font-extrabold">0:45</span>
        </div>
      </div>
      <p className="mt-3 text-[11px] leading-snug">Descendez lentement jusqu'à effleurer la chaise, poids sur les talons.</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#FDEAF3]">
        <div className="bg-brand h-full w-[45%] rounded-full" />
      </div>
      <TabBar active={2} />
    </div>
  );
}

export function CheckinScreen() {
  const rows = [
    { t: "Énergie", v: 3 },
    { t: "Sommeil", v: 2 },
    { t: "Bouffées de chaleur", v: 4 },
    { t: "Humeur", v: 3 },
  ];
  return (
    <div className="relative h-full px-4">
      <p className="text-[18px] font-extrabold">Mon check-in</p>
      <p className="text-[11px] text-[#7D6E7B]">10 secondes, promis.</p>
      <div className="mt-3 space-y-2.5">
        {rows.map((r) => (
          <div key={r.t}>
            <p className="text-[11px] font-bold">{r.t}</p>
            <div className="mt-1 flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={`h-7 flex-1 rounded-lg ${n === r.v ? "bg-[#D81B7F]" : "bg-[#FDEAF3]"}`} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] font-bold">Aujourd'hui</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {["Alcool", "Café après 14 h", "Plat épicé", "Stress", "Mauvaise nuit"].map((t, i) => (
          <span key={t} className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${i === 1 || i === 3 ? "bg-[#FDEAF3] text-[#B8146B] ring-1 ring-[#D81B7F]" : "bg-[#FFF8F5] text-[#7D6E7B]"}`}>
            {t}
          </span>
        ))}
      </div>
      <div className="mt-3 rounded-[14px] bg-[#FFF0E3] p-2.5 text-[10.5px] leading-snug">
        Vos bouffées sont plus fréquentes les jours avec café après 14 h.
      </div>
      <TabBar active={3} />
    </div>
  );
}

export function CoachScreen() {
  return (
    <div className="relative flex h-full flex-col px-4 pb-4">
      <p className="text-[18px] font-extrabold">Coach</p>
      <div className="mt-3 flex-1 space-y-2.5 text-[11.5px] leading-snug">
        <div className="ml-auto max-w-[80%] rounded-[16px] rounded-br-md bg-[#D81B7F] px-3 py-2 text-white">
          Je suis végétarienne, comment atteindre 25 g de protéines au déjeuner ?
        </div>
        <div className="max-w-[86%] rounded-[16px] rounded-bl-md bg-[#FFF8F5] px-3 py-2">
          Facile : 2 œufs (12 g) + 150 g de lentilles cuites (13 g). Ou un bol de skyr avec des graines. Voulez-vous
          3 idées de déjeuners ?
        </div>
        <div className="ml-auto max-w-[60%] rounded-[16px] rounded-br-md bg-[#D81B7F] px-3 py-2 text-white">Oui !</div>
      </div>
      <div className="flex items-center gap-2 rounded-full border border-[#f1e4ea] px-3 py-2">
        <span className="flex-1 text-[11px] text-[#7D6E7B]">Posez votre question…</span>
        <Mic size={14} className="text-[#7D6E7B]" />
        <span className="grid size-6 place-items-center rounded-full bg-[#D81B7F] text-white">
          <Send size={12} />
        </span>
      </div>
    </div>
  );
}

export function ReportScreen() {
  const bars = [5, 4, 4, 3, 3, 2, 2, 2];
  return (
    <div className="relative h-full px-4">
      <p className="text-[18px] font-extrabold">Rapport pour mon médecin</p>
      <p className="text-[11px] text-[#7D6E7B]">8 dernières semaines</p>
      <div className="mt-3 rounded-[18px] border border-[#f1e4ea] p-3">
        <p className="text-[11px] font-bold">Bouffées de chaleur / semaine</p>
        <div className="mt-2 flex h-[80px] items-end gap-1.5">
          {bars.map((b, i) => (
            <div key={i} className="bg-brand flex-1 rounded-t-md opacity-80" style={{ height: `${b * 18}%` }} />
          ))}
        </div>
      </div>
      <div className="mt-2.5 space-y-1.5 text-[11px]">
        {[
          ["Sommeil moyen", "2,6 / 5"],
          ["Déclencheur le plus noté", "Café après 14 h"],
          ["Séances réalisées", "19"],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between rounded-xl bg-[#FFF8F5] px-3 py-2">
            <span className="text-[#7D6E7B]">{k}</span>
            <span className="font-bold">{v}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-full bg-[#D81B7F] py-2.5 text-center text-[12px] font-bold text-white">Télécharger le PDF</div>
    </div>
  );
}
