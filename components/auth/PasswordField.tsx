"use client";

import { useState } from "react";
import { FieldIconSvg } from "@/components/auth/Field";

/** A password box with a show / hide eye, as on the LEAF sign-in page. */
export default function PasswordField({ id, name, label, autoComplete, minLength, placeholder }: {
  id: string;
  name: string;
  label: string;
  autoComplete: string;
  minLength?: number;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="grid gap-1.5" htmlFor={id}>
      <span className="text-[12.5px] font-semibold text-slate-200">{label}</span>
      <span className="group relative">
        <FieldIconSvg icon="lock" />
        <input id={id} name={name} type={show ? "text" : "password"} required minLength={minLength} autoComplete={autoComplete} placeholder={placeholder} className="auth-input pr-11 pl-10" />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white" aria-label={show ? "Hide password" : "Show password"}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {show
              ? <><path d="M3 3l18 18" /><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>
              : <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>}
          </svg>
        </button>
      </span>
    </label>
  );
}
