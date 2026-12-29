"use client";

import { useState } from "react";
import { footageKind } from "@/lib/sar";

/**
 * Where a shoot's footage lives. A Drive (or any web) link gets an Open button; a folder path on
 * a PC gets a Copy button, so you can paste it into File Explorer's address bar.
 * Browsers can't open folders on your computer from a web page, which is why paths are copied.
 */
export default function FootageLink({ value }: { value: string | null }) {
  const [copied, setCopied] = useState(false);
  const kind = footageKind(value);
  if (!value || !kind) return <span className="text-xs text-slate-500">Not saved yet</span>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const t = document.createElement("textarea");
      t.value = value; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); } finally { t.remove(); }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const safe = kind === "link" ? (() => { try { const u = new URL(value); return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null; } catch { return null; } })() : null;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${kind === "link" ? "bg-sky-500/15 text-sky-200" : "bg-white/10 text-slate-300"}`}>
        {kind === "link" ? (value.includes("drive.google") ? "Drive" : "Link") : "PC folder"}
      </span>
      <span className="min-w-0 truncate font-mono text-xs text-slate-300" title={value}>{value}</span>
      {safe ? (
        <a href={safe} target="_blank" rel="noopener noreferrer" className="btn-secondary shrink-0 px-2 py-1 text-xs">Open</a>
      ) : null}
      <button type="button" onClick={copy} className="btn-secondary shrink-0 px-2 py-1 text-xs" aria-live="polite">{copied ? "✓ Copied" : "Copy"}</button>
    </span>
  );
}
