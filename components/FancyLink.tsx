import Link from "next/link";

function Chars({ text, state }: { text: string; state: 1 | 2 }) {
  return (
    <span className={`roll-chars roll-${state}`} aria-hidden>
      {[...text].map((c, i) => (
        <span key={i} style={{ "--i": i } as React.CSSProperties}>{c === " " ? " " : c}</span>
      ))}
    </span>
  );
}

/**
 * The white glass pill (`btn-secondary`) whose label rolls up, letter by letter,
 * from `label` to `hoverLabel` on hover or keyboard focus. Styles: `.roll-*` in globals.css.
 */
export default function FancyLink({ href, label = "Sign in", hoverLabel = "Let's go", className = "" }: {
  href: string; label?: string; hoverLabel?: string; className?: string;
}) {
  return (
    <Link href={href} aria-label={label} className={`btn-secondary roll backdrop-blur ${className}`}>
      <span className="roll-stack">
        <Chars text={label} state={1} />
        <Chars text={hoverLabel} state={2} />
      </span>
    </Link>
  );
}
