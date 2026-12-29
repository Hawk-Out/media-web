import { brand } from "@/lib/brand";

export function YouTubeIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.7 15.1V8.9l5.8 3.1-5.8 3.1Z" />
    </svg>
  );
}

export function FacebookIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12Z" />
    </svg>
  );
}

/** YouTube and Facebook buttons. `compact` shows round icon buttons only. */
export default function Social({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const links = [
    { href: brand.youtube, label: "YouTube", Icon: YouTubeIcon, hover: "hover:bg-red-600 hover:border-red-500" },
    { href: brand.facebook, label: "Facebook", Icon: FacebookIcon, hover: "hover:bg-[#1877f2] hover:border-[#1877f2]" },
  ];
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {links.map(({ href, label, Icon, hover }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${brand.team} on ${label}`}
          className={`inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 text-sm font-medium text-slate-100 backdrop-blur transition ${hover} hover:text-white ${compact ? "h-10 w-10 justify-center" : "px-4 py-2"}`}>
          <Icon className="h-4 w-4" />
          {compact ? null : label}
        </a>
      ))}
    </div>
  );
}
