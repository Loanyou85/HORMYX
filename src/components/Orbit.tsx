/** Arcs en orbite, inspirés du trait du logo, en dégradé de marque à faible opacité. */
export function Orbit({ className = "", opacity = 0.22 }: { className?: string; opacity?: number }) {
  return (
    <svg viewBox="0 0 400 400" className={`pointer-events-none ${className}`} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="hx-orbit" x1="0" y1="0" x2="400" y2="400" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FF8C2E" />
          <stop offset=".5" stopColor="#FF5A5A" />
          <stop offset="1" stopColor="#EE0F8C" />
        </linearGradient>
      </defs>
      <g opacity={opacity} stroke="url(#hx-orbit)" strokeLinecap="round">
        <path d="M30 270C70 150 250 70 360 120" strokeWidth="10" />
        <path d="M60 330C150 320 300 250 370 170" strokeWidth="4" />
      </g>
    </svg>
  );
}
