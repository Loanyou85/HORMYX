import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BedDouble,
  Check,
  ChevronDown,
  Clock,
  CircleOff,
  Dumbbell,
  Pill,
  ShieldCheck,
  Stethoscope,
  TrendingDown,
  UserRound,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { ArrowBubble, ButtonLink } from "../components/Button";
import { Orbit } from "../components/Orbit";
import { PhoneFrame } from "../components/PhoneFrame";
import { CheckinScreen, CoachScreen, ReportScreen, ScanScreen, TodayScreen, WorkoutScreen } from "../components/mockups/Screens";
import { Footer } from "../components/Footer";
import { estRempli, FONDATEUR, FONDATEUR_PRET, PHOTOS, PRICE, QUESTION_COUNT, REVIEWS, SHOW_PLACEHOLDERS, TRUST_ITEMS, type Review } from "../config";
import { track } from "../lib/analytics";

const CTA = "/bilan";

function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-5 sm:px-8 ${className}`}>{children}</div>;
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-bold uppercase tracking-[0.12em] text-cta">
      <span className="bg-brand size-1.5 rounded-full" />
      {children}
    </p>
  );
}

const NAV = [
  { href: "#fonctionnalites", label: "Fonctionnalités" },
  { href: "#comment", label: "Comment ça marche" },
  { href: "#prix", label: "Prix" },
  { href: "#faq", label: "FAQ" },
];

function Header() {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 rounded-[22px] border border-line bg-surface/90 pl-3 pr-1.5 shadow-soft backdrop-blur-md sm:pl-4 sm:h-[72px] sm:pl-6 sm:pr-3">
        <Logo size={30} />
        <nav aria-label="Navigation principale" className="hidden items-center gap-7 lg:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="text-[16px] font-semibold text-ink/75 hover:text-ink">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            to="/connexion"
            aria-label="Se connecter"
            className="inline-flex size-10 items-center justify-center rounded-full text-[15px] font-semibold hover:bg-blush max-[359px]:hidden sm:size-auto sm:min-h-12 sm:px-3"
          >
            <UserRound size={22} className="sm:hidden" />
            <span className="hidden whitespace-nowrap sm:inline">Se connecter</span>
          </Link>
          <Link
            to={CTA}
            className="bg-cta-gradient inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full pl-4 pr-1.5 text-[14px] sm:h-12 font-bold text-white shadow-[0_8px_22px_-10px_rgb(238_15_140/.6)] hover:brightness-[1.06] sm:pl-5 sm:text-[16px]"
          >
            Mon bilan
            <ArrowBubble className="!size-8 sm:!size-9" />
          </Link>
        </div>
      </div>
    </header>
  );
}

/** Tranches d'âge du premier écran : un tap pré-remplit l'âge et ouvre le bilan (l'âge n'est pas une donnée de santé). */
const AGE_RANGES = [
  { label: "40-44 ans", age: 42 },
  { label: "45-49 ans", age: 47 },
  { label: "50-54 ans", age: 52 },
  { label: "55-59 ans", age: 57 },
  { label: "60 ans et +", age: 62 },
];
const ONBOARDING_KEY = "hormyx.onboarding.v1";

function preselectAge(age: number) {
  try {
    const s = JSON.parse(localStorage.getItem(ONBOARDING_KEY) ?? "null");
    if (s?.completed) return;
    // L'âge compte comme la question 1 : le bilan s'ouvre directement sur la question 2.
    localStorage.setItem(ONBOARDING_KEY, JSON.stringify({ stepId: null, completed: false, ...s, ageChoisi: true, answers: { ...s?.answers, age } }));
  } catch {
    /* stockage indisponible : le bilan démarre normalement */
  }
}

function QuizStart({ source, className = "mt-5" }: { source: string; className?: string }) {
  const navigate = useNavigate();
  const start = (age: number) => {
    preselectAge(age);
    track("onboarding_start_age", { age, source });
    navigate(CTA);
  };
  return (
    <div className={`animate-fade-up relative mx-auto max-w-xl rounded-[28px] ${className} bg-surface p-4 text-left shadow-[0_24px_60px_-28px_rgb(216_27_127/.45)] ring-1 ring-line sm:p-7`}>
      <p className="flex items-center justify-between gap-3 text-[13px] font-bold uppercase tracking-[0.1em] text-cta">
        <span>Question 1 sur {QUESTION_COUNT}</span>
        <span className="inline-flex items-center gap-1.5 normal-case tracking-normal text-muted">
          <Clock size={15} /> 2 min
        </span>
      </p>
      <h2 className="mt-1.5 text-[22px] font-extrabold leading-tight sm:text-[28px]">Pour commencer, quel âge avez-vous ?</h2>
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {AGE_RANGES.map((r, i) => (
          <button
            key={r.label}
            type="button"
            onClick={() => start(r.age)}
            className={`group flex min-h-14 items-center justify-center gap-1.5 whitespace-nowrap rounded-[18px] border-2 border-line bg-cream px-3 text-[17px] font-bold transition-[transform,border-color,background-color] hover:border-cta hover:bg-blush active:scale-[.98] ${i === AGE_RANGES.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}
          >
            {r.label}
            <ArrowRight size={17} className="shrink-0 text-cta transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-[14px] leading-snug text-muted">
        {QUESTION_COUNT} questions simples, puis un aperçu de votre plan : protéines, séances et priorités.
      </p>
    </div>
  );
}

function MidCta({ source, children }: { source: string; children: ReactNode }) {
  return (
    <div className="mx-auto mt-10 max-w-sm text-center">
      <ButtonLink to={CTA} block arrow onClick={() => track("landing_cta", { source })}>
        {children}
      </ButtonLink>
      <p className="mt-2.5 text-[14px] text-muted">2 minutes, sans engagement</p>
    </div>
  );
}

/** Ce qui gêne le plus à cet âge : défile dans le titre pour que chacune s'y reconnaisse. */
const PAINS = ["Du ventre en plus\u00a0?", "Nuits agitées\u00a0?", "Bouffées de chaleur\u00a0?", "Fatigue dès 15\u00a0h\u00a0?", "Fringales du soir\u00a0?", "Des kilos en plus\u00a0?"];

/**
 * Une seule phrase à la fois : l'ancienne sort, PUIS la nouvelle entre (jamais deux superposées).
 * Hauteur fixe d'une ligne : le reste du titre ne bouge pas.
 */
function RotatingPain() {
  const [i, setI] = useState(0);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let swap = 0;
    const t = window.setInterval(() => {
      setVisible(false);
      swap = window.setTimeout(() => {
        setI((n) => (n + 1) % PAINS.length);
        setVisible(true);
      }, 280);
    }, 2400);
    return () => {
      window.clearInterval(t);
      window.clearTimeout(swap);
    };
  }, []);
  return (
    <span className="block h-[1.15em] overflow-hidden whitespace-nowrap text-[32px] leading-[1.15] sm:text-[66px] lg:text-[80px]" aria-hidden="true">
      <span
        className={`text-brand inline-block transition-[opacity,transform] duration-[280ms] ease-out ${visible ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"}`}
      >
        {PAINS[i]}
      </span>
    </span>
  );
}

function FloatChip({ className, icon: Icon, children, delay = "0s" }: { className: string; icon: typeof Clock; children: ReactNode; delay?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-float absolute z-10 flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-left text-[13px] font-bold leading-tight text-[#2B1A2E] shadow-[0_18px_40px_-12px_rgb(0_0_0/.45)] sm:text-[15px] ${className}`}
      style={{ animationDelay: delay }}
    >
      <span className="bg-cta-gradient grid size-8 shrink-0 place-items-center rounded-xl text-white">
        <Icon size={17} />
      </span>
      {children}
    </div>
  );
}

/** « Créé par [Prénom], [rôle], avec [expert] » : masquée en production tant que FONDATEUR n'est pas rempli. */
function CreePar() {
  if (!FONDATEUR_PRET && !SHOW_PLACEHOLDERS) return null;
  const f = FONDATEUR;
  const expert = f.expert.trim() ? `, avec ${f.expert}` : "";
  return (
    <p className="mx-auto mt-4 max-w-xl text-[15px] font-semibold leading-snug text-white/85 sm:text-[16px]">
      Créé par {f.prenom}, {f.role}
      {expert}
    </p>
  );
}

function Hero() {
  const facts = [
    { icon: Clock, t: "Bilan en 2 minutes" },
    { icon: BadgeCheck, t: "Sans engagement" },
    { icon: ShieldCheck, t: "Résiliable en 1 clic" },
  ];
  return (
    <section className="relative -mt-[76px] overflow-hidden rounded-b-[36px] bg-[#24142a] pt-[76px] text-white sm:-mt-[88px] sm:rounded-b-[56px] sm:pt-[88px]">
      {/* Halos de couleur de la marque */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-10 size-[340px] rounded-full bg-[#ee0f8c] opacity-45 blur-[90px] sm:size-[520px]" />
        <div className="absolute -right-28 top-[260px] size-[300px] rounded-full bg-[#ff8c2e] opacity-35 blur-[90px] sm:size-[480px]" />
        <div className="absolute bottom-0 left-1/2 size-[380px] -translate-x-1/2 rounded-full bg-[#d81b7f] opacity-30 blur-[110px]" />
        <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/.07)_1px,transparent_1px)] [background-size:22px_22px]" />
      </div>

      <Container className="relative pt-6 text-center sm:pt-16">
        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-[13px] font-bold text-white ring-1 ring-white/20 backdrop-blur sm:text-[14px]">
          <span className="bg-brand size-2 rounded-full" aria-hidden="true" />
          Périménopause et ménopause, de 40 à 65 ans
        </p>
        <h1 className="animate-fade-up mx-auto mt-4 max-w-4xl text-[36px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:mt-6 sm:text-[66px] lg:text-[80px]">
          <span className="sr-only">Du ventre en plus, nuits agitées, bouffées de chaleur, fatigue ? </span>
          <RotatingPain />
          <span className="mt-1 block">Ce n'est pas votre volonté.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-[17px] leading-snug text-white/80 sm:mt-5 sm:text-[21px] sm:leading-relaxed">
          Votre corps a changé avec les hormones. Votre plan doit changer aussi :{" "}
          <strong className="font-bold text-white">quoi manger, quels mouvements</strong>, 15 minutes par jour.
        </p>

        <QuizStart source="hero" className="mt-6 text-ink" />

        <CreePar />

        <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 text-[15px] font-semibold text-white/85 sm:text-[17px]">
          {facts.map((f) => (
            <li key={f.t} className="inline-flex items-center gap-2">
              <f.icon size={18} className="text-[#ff9d4d]" />
              {f.t}
            </li>
          ))}
        </ul>

        <Photo slot="hero" className="mx-auto mt-10 aspect-[4/3] w-full max-w-[420px] rounded-[28px] text-ink" />
        <div className="relative mx-auto mt-12 max-w-[420px] pb-14 sm:mt-16 sm:pb-20">
          <FloatChip icon={Dumbbell} className="-left-1 top-16 sm:-left-16">
            Plan adapté
            <br />à votre âge
          </FloatChip>
          <FloatChip icon={Clock} className="-right-1 top-[230px] sm:-right-14" delay="-2s">
            15 min
            <br />
            par jour
          </FloatChip>
          <FloatChip icon={Check} className="-left-1 bottom-28 sm:-left-12" delay="-4s">
            À la maison,
            <br />
            sans matériel
          </FloatChip>
          <PhoneFrame className="ring-1 ring-white/15 shadow-[0_40px_90px_-20px_rgb(0_0_0/.6)]">
            <TodayScreen />
          </PhoneFrame>
        </div>
      </Container>
    </section>
  );
}

function TrustStrip() {
  // Uniquement des éléments vrais : rien n'est affiché tant que TRUST_ITEMS est vide.
  if (TRUST_ITEMS.length === 0) return null;
  return (
    <div className="border-y border-line bg-cream py-4">
      <Container className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-[15px] font-semibold text-muted">
        {TRUST_ITEMS.map((t) => (
          <span key={t} className="inline-flex items-center gap-2">
            <ShieldCheck size={18} className="text-cta" /> {t}
          </span>
        ))}
      </Container>
    </div>
  );
}

function Problem() {
  const cards = [
    {
      icon: Dumbbell,
      t: "Le muscle fond sans bruit",
      d: "Avec la baisse des œstrogènes, la masse musculaire diminue plus vite. Moins de muscle, c'est moins d'énergie et un corps qui stocke plus.",
    },
    {
      icon: TrendingDown,
      t: "Le gras se déplace vers le ventre",
      d: "À la ménopause, la graisse a tendance à se loger autour de la taille, même quand on mange comme avant.",
    },
    {
      icon: BedDouble,
      t: "Le sommeil tire tout le reste",
      d: "Nuits hachées, fatigue, fringales du soir : quand le sommeil flanche, tout devient plus difficile.",
    },
  ];
  return (
    <section className="bg-cream py-20">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Ce qui change après 40 ans</Eyebrow>
          <h2 className="mt-4 text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[50px]">Votre corps ne suit plus les mêmes règles.</h2>
          <p className="mt-4 text-[18px] text-muted">C'est votre corps qui fonctionne différemment. Il lui faut un plan différent.</p>
        </div>
        <Photo slot="probleme" className="mx-auto mt-10 aspect-[16/9] w-full max-w-3xl rounded-[28px]" />
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {cards.map((c) => (
            <article key={c.t} className="rounded-[20px] bg-surface p-7 shadow-soft">
              <span className="grid size-12 place-items-center rounded-2xl bg-blush text-cta">
                <c.icon size={24} />
              </span>
              <h3 className="mt-5 text-[20px] font-bold">{c.t}</h3>
              <p className="mt-2 text-[16px] leading-relaxed text-muted">{c.d}</p>
            </article>
          ))}
        </div>
        <MidCta source="probleme">Voir ce qui change pour moi</MidCta>
      </Container>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { t: "Votre bilan", d: "2 minutes de questions sur votre corps, vos symptômes et votre quotidien." },
    { t: "Votre plan personnalisé", d: "Objectif protéines, séances adaptées à votre niveau et vos 3 priorités." },
    { t: "3 gestes par jour", d: "Scanner votre assiette, faire votre séance, noter vos symptômes. 15 minutes au total." },
  ];
  return (
    <section id="comment" className="scroll-mt-24 py-20">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Comment ça marche</Eyebrow>
          <h2 className="mt-4 text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[50px]">Simple, du premier jour au dernier.</h2>
        </div>
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.t} className="relative rounded-[20px] border border-line bg-surface p-7">
              <span className="text-brand font-display text-[44px] font-semibold leading-none">{i + 1}</span>
              <h3 className="mt-4 text-[20px] font-bold">{s.t}</h3>
              <p className="mt-2 text-[16px] leading-relaxed text-muted">{s.d}</p>
            </li>
          ))}
        </ol>
        <MidCta source="comment">Commencer mon bilan</MidCta>
      </Container>
    </section>
  );
}

function Features() {
  const items: { eyebrow: string; t: string; d: string; points: string[]; screen: ReactNode }[] = [
    {
      eyebrow: "Scanner d'assiette",
      t: "Prenez votre assiette en photo, on vous dit si vous avez assez de protéines.",
      d: "Une estimation en quelques secondes et un seul conseil concret pour ajuster votre repas.",
      points: ["Protéines estimées et légumes", "Toujours modifiable à la main", "Saisie manuelle si la photo ne suffit pas"],
      screen: <ScanScreen />,
    },
    {
      eyebrow: "Séance du jour",
      t: "10 à 20 minutes à la maison, sans matériel.",
      d: "Une chaise, deux bouteilles d'eau et vous. La difficulté augmente avec vous, toutes les deux semaines.",
      points: ["Consigne claire pour chaque mouvement", "Minuteur intégré", "Séance douce les jours de fatigue"],
      screen: <WorkoutScreen />,
    },
    {
      eyebrow: "Journal des symptômes",
      t: "10 secondes par jour pour comprendre ce qui déclenche vos bouffées.",
      d: "Énergie, sommeil, bouffées, humeur, fringales. HORMYX repère les liens avec l'alcool, le café, le stress.",
      points: ["Check-in en quelques touches", "Déclencheurs repérés automatiquement", "Graphiques sur 4 et 12 semaines"],
      screen: <CheckinScreen />,
    },
    {
      eyebrow: "Coach",
      t: "Posez vos questions, réponse claire en 10 secondes.",
      d: "Des réponses courtes, adaptées à votre profil. Et quand il faut voir un médecin, le coach vous le dit.",
      points: ["Réponses en 5 lignes maximum", "Basées sur votre plan", "Jamais de diagnostic"],
      screen: <CoachScreen />,
    },
    {
      eyebrow: "Rapport médecin",
      t: "Un résumé à montrer à votre prochain rendez-vous.",
      d: "Vos symptômes, leur fréquence, leur évolution et vos déclencheurs dans un PDF clair. Pour profiter de chaque minute de consultation.",
      points: ["PDF à télécharger ou envoyer", "Vos données, sous votre contrôle"],
      screen: <ReportScreen />,
    },
  ];
  return (
    <section id="fonctionnalites" className="scroll-mt-24 bg-cream py-20">
      <Container className="space-y-24">
        {items.map((f, i) => (
          <div key={f.eyebrow} className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
            <div className={i % 2 ? "md:order-2" : ""}>
              <Eyebrow>{f.eyebrow}</Eyebrow>
              <h3 className="mt-4 text-[30px] font-extrabold leading-[1.08] tracking-[-0.025em] sm:text-[40px]">{f.t}</h3>
              <p className="mt-4 text-[17px] leading-relaxed text-muted">{f.d}</p>
              <ul className="mt-6 space-y-3">
                {f.points.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[16px] font-medium">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-blush text-cta">
                      <Check size={14} strokeWidth={3} />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className={i % 2 ? "md:order-1" : ""}>
              <PhoneFrame>{f.screen}</PhoneFrame>
            </div>
          </div>
        ))}
      </Container>
    </section>
  );
}

function NotThis() {
  const items = [
    { icon: CircleOff, t: "Pas un régime à 1 200 calories", d: "On ne compte pas les calories. On nourrit votre muscle." },
    { icon: Pill, t: "Pas de compléments à vendre", d: "Aucun produit, aucune gélule. Seulement des habitudes." },
    { icon: Stethoscope, t: "Pas un avis médical", d: "Un programme de bien-être, qui vous renvoie vers votre médecin quand il le faut." },
  ];
  return (
    <section className="py-20">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Soyons clairs</Eyebrow>
          <h2 className="mt-4 text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[50px]">Ce que HORMYX n'est pas</h2>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {items.map((c) => (
            <div key={c.t} className="rounded-[20px] bg-peach p-7">
              <c.icon size={26} className="text-cta" />
              <h3 className="mt-4 text-[19px] font-bold">{c.t}</h3>
              <p className="mt-2 text-[16px] text-muted">{c.d}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/** Emplacement à remplir : visible seulement en développement / aperçu, jamais en production. */
function ToFill({ label, className = "" }: { label: string; className?: string }) {
  if (!SHOW_PLACEHOLDERS) return null;
  return (
    <div className={`grid place-items-center rounded-[24px] border-2 border-dashed border-cta/50 bg-blush/60 p-6 text-center text-[15px] font-bold text-cta ${className}`}>
      [À REMPLIR : {label}]
    </div>
  );
}

function Photo({ slot, className }: { slot: keyof typeof PHOTOS; className: string }) {
  const p = PHOTOS[slot];
  if (!p.src) return <ToFill label="photo réelle avec droit à l'image" className={className} />;
  return <img src={p.src} alt={p.alt} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
}

/** Qui est derrière HORMYX : masquée en production tant que FONDATEUR contient des [crochets]. */
function Fondateur() {
  if (!FONDATEUR_PRET && !SHOW_PLACEHOLDERS) return null;
  const f = FONDATEUR;
  const nomComplet = `${f.prenom} ${f.nom}`;
  return (
    <section className="py-16 sm:py-20">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px]">Qui est derrière HORMYX</h2>
        </div>
        <div className="mx-auto mt-8 flex max-w-3xl flex-col items-center gap-5 rounded-[28px] bg-surface p-6 text-center shadow-soft ring-1 ring-line sm:flex-row sm:items-start sm:gap-7 sm:p-8 sm:text-left">
          {f.photo ? (
            <img
              src={f.photo}
              alt={`${nomComplet}, fondatrice de HORMYX`}
              loading="lazy"
              decoding="async"
              width={128}
              height={128}
              className="size-28 shrink-0 rounded-full object-cover ring-4 ring-blush sm:size-32"
            />
          ) : (
            <div
              role="img"
              aria-label={`${nomComplet}, fondatrice de HORMYX`}
              className="grid size-28 shrink-0 place-items-center rounded-full bg-blush text-[40px] font-extrabold text-cta ring-4 ring-blush sm:size-32"
            >
              {SHOW_PLACEHOLDERS && !f.photo ? <span className="px-3 text-center text-[13px] leading-tight">[photo ronde]</span> : f.prenom.charAt(0)}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[22px] font-extrabold leading-tight">{nomComplet}</p>
            <p className="mt-1 text-[16px] font-semibold text-cta">{f.role}</p>
            <p className="mt-3 text-[17px] leading-relaxed">
              J'ai créé HORMYX parce que {f.raison}.
              {f.expert.trim() && <> Le programme a été construit avec {f.expert}.</>}
              {f.complement.trim() && <> {f.complement}</>}
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}

/** Seuls les avis entièrement remplis (sans [crochets]) sont affichés. */
function avisReels(liste: Review[]) {
  return liste.filter(
    (r) => r.age > 0 && estRempli(r.prenom) && estRempli(r.citation) && (r.resultat === undefined || r.resultat.trim() === "" || estRempli(r.resultat)),
  );
}

/** « Elles ont testé HORMYX » : uniquement des retours réels (config.ts > REVIEWS). Masqué en production si vide. */
function Reviews() {
  const avis = avisReels(REVIEWS);
  if (avis.length === 0 && !SHOW_PLACEHOLDERS) return null;
  return (
    <section className="bg-cream py-16 sm:py-20">
      <Container>
        <h2 className="text-center text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px]">Elles ont testé HORMYX</h2>
        <div className="mx-auto mt-8 grid max-w-5xl gap-4 md:grid-cols-3 md:gap-5">
          {avis.length > 0
            ? avis.map((r) => (
                <figure key={r.prenom + r.age + r.citation} className="flex flex-col rounded-[24px] bg-surface p-6 shadow-soft ring-1 ring-line">
                  <blockquote className="text-[17px] leading-relaxed">« {r.citation} »</blockquote>
                  {r.resultat?.trim() && (
                    <p className="mt-4 inline-flex self-start rounded-full bg-blush px-3 py-1.5 text-[15px] font-bold text-cta">{r.resultat}</p>
                  )}
                  <figcaption className="mt-5 flex items-center gap-3">
                    {r.photo && <img src={r.photo} alt="" loading="lazy" decoding="async" className="size-11 rounded-full object-cover" />}
                    <span className="text-[16px] font-bold">
                      {r.prenom}, {r.age} ans
                    </span>
                  </figcaption>
                </figure>
              ))
            : [1, 2, 3].map((n) => (
                <ToFill
                  key={n}
                  label={`témoignage réel n° ${n} : prénom, âge, sa phrase mot pour mot, résultat concret si elle l'a donné (config.ts > REVIEWS)`}
                  className="min-h-40"
                />
              ))}
        </div>
        {avis.length > 0 && (
          <p className="mt-6 text-center text-[14px] text-muted">Témoignages d'utilisatrices, publiés avec leur accord. Les ressentis varient d'une personne à l'autre.</p>
        )}
      </Container>
    </section>
  );
}

function Pricing() {
  const inclus = [
    "Votre plan personnalisé, ajustable à tout moment",
    "Scanner d'assiette et idées de repas",
    "Séance du jour, 10 à 20 minutes",
    "Journal des symptômes et insights",
    "Rapport PDF pour votre médecin",
    "Coach disponible tous les jours",
  ];
  return (
    <section id="prix" className="scroll-mt-24 relative overflow-hidden bg-cream py-20">
      <Orbit className="absolute -right-32 top-10 w-[460px]" opacity={0.15} />
      <Container className="relative">
        <div className="mx-auto max-w-md rounded-[28px] bg-surface p-8 shadow-soft">
          <Eyebrow>Un seul abonnement</Eyebrow>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="text-[52px] font-extrabold leading-none">{PRICE.amount} €</span>
            <span className="text-[18px] font-semibold text-muted">/ mois</span>
          </p>
          <p className="mt-2 text-[16px] font-semibold text-ink">Sans engagement · Résiliable en 1 clic</p>
          <ul className="mt-6 space-y-3">
            {inclus.map((i) => (
              <li key={i} className="flex items-start gap-3 text-[16px]">
                <Check size={20} className="mt-0.5 shrink-0 text-cta" strokeWidth={2.5} />
                {i}
              </li>
            ))}
          </ul>
          <ButtonLink to={CTA} block arrow className="mt-8">
            Faire mon bilan
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}

const FAQ_ITEMS = [
  {
    q: "Comment résilier ?",
    a: "Depuis votre profil, en un clic, à tout moment. Vous gardez l'accès jusqu'à la fin du mois payé. Aucun engagement, aucune justification.",
  },
  {
    q: "Est-ce adapté si je n'ai jamais fait de sport ?",
    a: "Oui. Le bilan détermine votre niveau et les premières séances sont pensées pour démarrer en douceur. La difficulté augmente seulement si vous faites vos séances.",
  },
  {
    q: "Je suis végétarienne, est-ce que ça marche ?",
    a: "Oui. Les idées de repas et les conseils protéines tiennent compte de votre alimentation : végétarienne, peu de viande, sans lactose, sans gluten.",
  },
  {
    q: "Le scan d'assiette est-il précis ?",
    a: "C'est une estimation. Il vous donne un ordre de grandeur fiable pour savoir si votre repas contient assez de protéines, et vous pouvez toujours corriger à la main.",
  },
  {
    q: "Mes données sont-elles protégées ?",
    a: "Vos données sont hébergées dans l'Union européenne et chiffrées. Elles ne sont jamais vendues ni transmises aux régies publicitaires. Vous pouvez les exporter ou supprimer votre compte à tout moment.",
  },
  {
    q: "Est-ce un avis médical ?",
    a: "Non. HORMYX est un programme de bien-être. Il ne pose pas de diagnostic et ne remplace pas votre médecin. Pour tout symptôme inquiétant, consultez un professionnel de santé.",
  },
];

function Faq() {
  return (
    <section id="faq" className="scroll-mt-24 py-20">
      <Container className="max-w-3xl">
        <h2 className="text-center text-[34px] font-extrabold tracking-[-0.03em] sm:text-[50px]">Questions fréquentes</h2>
        <div className="mt-10 space-y-3">
          {FAQ_ITEMS.map((f) => (
            <details key={f.q} className="group rounded-[20px] border border-line bg-surface px-6 open:bg-cream">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-bold">
                {f.q}
                <ChevronDown size={20} className="shrink-0 text-cta transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-5 text-[16px] leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="pb-20">
      <Container>
        <div className="bg-brand relative overflow-hidden rounded-[32px] px-4 py-14 text-center text-white sm:px-6 sm:py-20">
          <h2 className="text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[52px]">Votre plan vous attend.</h2>
          <p className="mx-auto mt-3 max-w-md text-[17px] font-medium">2 minutes de bilan, et vous savez exactement quoi faire demain matin.</p>
          <QuizStart source="final" className="mt-8 text-ink" />
        </div>
      </Container>
    </section>
  );
}

/** Précharge le bilan dès le premier geste (ou quand la page est au repos) : il s'ouvre sans attente. */
function usePrefetchBilan() {
  useEffect(() => {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      void import("../onboarding/Onboarding");
    };
    const events = ["pointerdown", "touchstart", "scroll", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, go, { once: true, passive: true }));
    const idle = window.setTimeout(go, 2500);
    return () => {
      window.clearTimeout(idle);
      events.forEach((e) => window.removeEventListener(e, go));
    };
  }, []);
}

export default function Landing() {
  useEffect(() => {
    track("landing_view");
  }, []);
  usePrefetchBilan();
  return (
    <>
      <Header />
      <main>
        <Hero />
        <TrustStrip />
        <Problem />
        <HowItWorks />
        <Features />
        <NotThis />
        <Fondateur />
        <Reviews />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
