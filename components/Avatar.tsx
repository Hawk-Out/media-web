/* eslint-disable @next/next/no-img-element */

/** A round profile picture, or the person's initials on the Mars-orange gradient when there is none. */
export default function Avatar({ name, src, className = "h-10 w-10", textClass = "text-sm" }: {
  name: string;
  src?: string | null;
  className?: string;
  textClass?: string;
}) {
  // A SAR guest's name ends with their sub-team in brackets, e.g. "Guest (Arm)": leave that part out.
  const initials = name
    .replace(/\(.*?\)/g, " ")
    .split(/[\s@._()-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";
  if (src) {
    return <img src={src} alt="" className={`shrink-0 rounded-full object-cover ring-1 ring-white/15 ${className}`} />;
  }
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-mars-400 to-mars-600 font-display font-bold text-slate-950 ring-1 ring-white/15 ${className} ${textClass}`}>
      {initials}
    </span>
  );
}
