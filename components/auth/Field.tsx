export const FIELD_ICONS = {
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></>,
  phone: <path d="M6.6 3.5h2.6l1.4 4-2 1.3a12 12 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6A2.1 2.1 0 0 1 18.4 20 15.5 15.5 0 0 1 4 5.6a2.1 2.1 0 0 1 2.6-2.1Z" />,
  lock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l2 2M15 8l2 2" /></>,
};
export type FieldIcon = keyof typeof FIELD_ICONS;

export function FieldIconSvg({ icon }: { icon: FieldIcon }) {
  return (
    <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-mars-300" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{FIELD_ICONS[icon]}</svg>
  );
}

/** A labelled text box in the sign-in style, with a small icon. */
export default function Field({ label, icon, ...input }: React.ComponentProps<"input"> & { label: string; icon?: FieldIcon }) {
  return (
    <label className="grid gap-1.5" htmlFor={input.id}>
      <span className="text-[12.5px] font-semibold text-slate-200">{label}</span>
      <span className="group relative">
        {icon ? <FieldIconSvg icon={icon} /> : null}
        <input {...input} className={`auth-input ${icon ? "pl-10" : ""} ${input.className ?? ""}`} />
      </span>
    </label>
  );
}

/** The gooey pill button from the LEAF sign-in page: drops of colour rise and merge on hover. */
export function GooeyButton({ children, className = "", ...props }: React.ComponentProps<"button">) {
  return (
    <button {...props} className={`gooey-btn group ${className}`}>
      <svg aria-hidden="true" className="absolute size-0">
        <filter id="umrt-goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
          <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" />
        </filter>
      </svg>
      <span aria-hidden="true" className="absolute -inset-3 -z-10" style={{ filter: "url(#umrt-goo)" }}>
        {[0, 90, 30, 120, 60].map((delay, i) => (
          <span key={i} className="gooey-drop" style={{ left: `${i * 20 + 10}%`, transitionDelay: `${delay}ms` }} />
        ))}
      </span>
      {children}
    </button>
  );
}
