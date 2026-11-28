import Link from "next/link";
import { useId } from "react";

/** The mark: a pearl with a bronze magnifier ring over it. */
export function Mark({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden focusable="false">
      <defs>
        <radialGradient id={`p${id}`} cx="0.34" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#f6e4d6" />
          <stop offset="0.7" stopColor="#e9c9b6" />
          <stop offset="1" stopColor="#cfd9e8" />
        </radialGradient>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3d3b6" />
          <stop offset="0.5" stopColor="#b07a52" />
          <stop offset="1" stopColor="#7a4a2e" />
        </linearGradient>
      </defs>
      <circle cx="12.5" cy="13" r="9.5" fill={`url(#p${id})`} />
      <circle cx="16.5" cy="14.5" r="7.2" fill="none" stroke={`url(#b${id})`} strokeWidth="1.5" />
      <line x1="21.7" y1="19.7" x2="27.5" y2="25.5" stroke={`url(#b${id})`} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo() {
  return (
    <Link href="/" className="logo" aria-label="fineprint home">
      <Mark />
      <span className="wm">fine<i>print</i></span>
    </Link>
  );
}
