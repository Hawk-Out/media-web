"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * A form button that answers at once: it shows a small spinner while the change is saved and a
 * tick for a moment after. The page then updates in place, so it never jumps or scrolls away.
 * With name/value (for example Approve and Ask for changes in one form) only the pressed one spins.
 * A button with its own server action (formAction={fn}) is told apart by that action instead,
 * because React sends its own name for such a button and won't take a name or value.
 * With confirmText (for deletes) the browser asks "are you sure?" first, and nothing is sent on Cancel.
 */
export default function SubmitButton({ children, className = "btn-secondary", doneLabel = "Saved", name, value, confirmText, ...rest }: React.ComponentProps<"button"> & { doneLabel?: string; confirmText?: string }) {
  const { pending, data, action } = useFormStatus();
  const own = typeof rest.formAction === "function";
  const mine = pending && (own ? action === rest.formAction : !name || data?.get(name) === value);
  const [done, setDone] = useState(false);
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !mine) {
      setDone(true);
      const t = setTimeout(() => setDone(false), 1600);
      was.current = false;
      return () => clearTimeout(t);
    }
    was.current = mine;
  }, [mine]);
  return (
    <button {...rest} onClick={confirmText ? (e) => { if (!window.confirm(confirmText)) e.preventDefault(); else rest.onClick?.(e); } : rest.onClick} name={own ? undefined : name} value={own ? undefined : value} disabled={pending || rest.disabled} aria-busy={mine || undefined} className={`${className} relative`}>
      <span className={mine || done ? "invisible" : ""}>{children}</span>
      {mine ? (
        <span className="absolute inset-0 grid place-items-center" aria-hidden>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        </span>
      ) : done ? (
        <span className="absolute inset-0 grid place-items-center gap-1 text-emerald-300" role="status">✓ {doneLabel}</span>
      ) : null}
    </button>
  );
}
