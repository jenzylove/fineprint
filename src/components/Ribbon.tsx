import { useId } from "react";

const HERO = "M 760 -80 C 980 20 1250 110 1270 330 C 1290 540 1010 650 720 705 C 430 760 170 650 -80 735";
const DIV = "M -60 86 C 260 10 560 120 860 62 C 1100 16 1260 40 1460 78";

/** A satin bronze ribbon with a porous band beside it, drawn in SVG. */
export default function Ribbon({ variant = "hero", className, style }: { variant?: "hero" | "divider"; className?: string; style?: React.CSSProperties }) {
  const uid = useId().replace(/:/g, "");
  const hero = variant === "hero";
  const d = hero ? HERO : DIV;
  const vb = hero ? "0 0 1400 900" : "0 0 1400 140";
  const w = hero ? 26 : 12;
  const band = hero ? 120 : 46;
  const specks = [
    [8, 10, 2.6], [30, 6, 1.4], [52, 18, 3.2], [70, 8, 1.2], [14, 34, 1.6], [40, 30, 2.2], [62, 40, 1.4], [76, 30, 2.8],
    [6, 56, 3], [26, 52, 1.2], [46, 60, 2.4], [66, 64, 1.6], [18, 74, 2], [38, 78, 3.4], [58, 76, 1.3], [78, 54, 1.8],
  ];
  return (
    <svg className={className} style={style} viewBox={vb} preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
      <defs>
        <linearGradient id={`b${uid}`} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" style={{ stopColor: "var(--bronze-1)" }} />
          <stop offset="0.22" style={{ stopColor: "var(--bronze-3)" }} />
          <stop offset="0.45" style={{ stopColor: "var(--bronze-2)" }} />
          <stop offset="0.62" style={{ stopColor: "var(--bronze-3)" }} />
          <stop offset="0.8" style={{ stopColor: "var(--bronze-4)" }} />
          <stop offset="1" style={{ stopColor: "var(--bronze-3)" }} />
        </linearGradient>
        <pattern id={`s${uid}`} width="84" height="84" patternUnits="userSpaceOnUse" patternTransform="scale(0.62)">
          <rect width="84" height="84" style={{ fill: "var(--speck-bg)" }} />
          {specks.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} style={{ fill: "var(--speck)" }} opacity={0.55 + (i % 3) * 0.15} />)}
        </pattern>
        <filter id={`f${uid}`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={hero ? 2.2 : 1.2} /></filter>
        <filter id={`sh${uid}`} x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation={hero ? 14 : 6} /></filter>
      </defs>
      <g transform={hero ? "translate(54 40)" : "translate(0 22)"}>
        <path d={d} fill="none" stroke={`url(#s${uid})`} strokeWidth={band} strokeLinecap="round" opacity="0.95" />
      </g>
      {[-1, 1, 2, 3, 4].map((k) => (
        <path key={k} d={d} fill="none" style={{ stroke: "var(--bronze-2)" }} strokeWidth={0.6} opacity={0.35} transform={`translate(${k * (hero ? 9 : 5) - (hero ? 46 : 18)} ${k * (hero ? -7 : -3)})`} />
      ))}
      <path d={d} fill="none" stroke="rgba(70,40,20,.35)" strokeWidth={w} filter={`url(#sh${uid})`} transform={`translate(0 ${hero ? 22 : 8})`} />
      <path d={d} fill="none" style={{ stroke: "var(--bronze-1)" }} strokeWidth={w} strokeLinecap="round" transform={`translate(0 ${hero ? 5 : 2})`} />
      <path d={d} fill="none" stroke={`url(#b${uid})`} strokeWidth={w} strokeLinecap="round" />
      <path d={d} fill="none" stroke="rgba(255,244,232,.85)" strokeWidth={hero ? 5 : 2.5} strokeLinecap="round" filter={`url(#f${uid})`} transform={`translate(${hero ? -3 : -1} ${hero ? -8 : -3})`} />
    </svg>
  );
}

export function RibbonDivider({ flip }: { flip?: boolean }) {
  return <div className="ribbon-div" style={flip ? { transform: "scaleX(-1)" } : undefined}><Ribbon variant="divider" /></div>;
}
