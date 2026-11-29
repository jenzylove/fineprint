import Link from "next/link";

/** The mark: the asterisk that sends you to the fine print. Five arms keep the line, one tells the truth. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden focusable="false">
      <g strokeLinecap="round" strokeWidth="6.4" stroke="currentColor">
        <line x1="16" y1="4" x2="16" y2="28" />
        <line x1="5.6" y1="10" x2="26.4" y2="22" />
        <line x1="16" y1="16" x2="5.6" y2="22" />
        <line x1="16" y1="16" x2="26.4" y2="10" stroke="var(--hot)" />
      </g>
    </svg>
  );
}

/** Inline asterisk for a claim that has fine print under it. */
export function Ast() {
  return <span className="ast" aria-hidden><Mark /></span>;
}

export default function Logo() {
  return (
    <Link href="/" className="logo" aria-label="Fineprint home">
      <span className="wm">fineprint</span>
      <Mark />
    </Link>
  );
}
