"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import SubmitButton from "@/components/SubmitButton";

const OUT = 512; // saved picture size, px (square)
const MAX_IN = 8 * 1024 * 1024; // largest photo we accept to crop

/**
 * Profile picture picker. Choose a photo, drag to place it and use the slider to zoom; the
 * square inside the circle is what gets saved, as a 512 × 512 JPEG (about 50 to 150 KB), so big
 * phone photos never reach the server. The cropped file goes into the form's `avatar` field.
 */
export default function AvatarPicker({ current, name, saveAction }: { current: string | null; name: string; saveAction?: (fd: FormData) => Promise<void> }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const outRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // offset of the image centre, in box px
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false); // the cropped file is in the form and can be saved
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const BOX = 224;

  const onFile = (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("Please choose a photo (JPG, PNG or WebP).");
    if (f.size > MAX_IN) return setError("That photo is over 8 MB. Please choose a smaller one.");
    const url = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => { setReady(false); setImg(im); setZoom(1); setPos({ x: 0, y: 0 }); };
    im.onerror = () => setError("That file couldn't be read as a picture.");
    im.src = url;
  };

  // Base scale: the shorter side fills the box.
  const base = img ? BOX / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const scale = base * zoom;
  const w = img ? img.naturalWidth * scale : 0;
  const h = img ? img.naturalHeight * scale : 0;
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.max(-(w - BOX) / 2, Math.min((w - BOX) / 2, p.x)),
    y: Math.max(-(h - BOX) / 2, Math.min((h - BOX) / 2, p.y)),
  });

  // Render the crop into the hidden file input whenever it changes.
  useEffect(() => {
    if (!img) return;
    const p = clamp(pos);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = OUT;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    const k = OUT / BOX;
    ctx.drawImage(img, (BOX / 2 - w / 2 + p.x) * k, (BOX / 2 - h / 2 + p.y) * k, w * k, h * k);
    const t = window.setTimeout(() => {
      canvas.toBlob((blob) => {
        if (!blob || !outRef.current) return;
        const file = new File([blob], "avatar.jpg", { type: "image/jpeg" });
        const dt = new DataTransfer();
        dt.items.add(file);
        outRef.current.files = dt.files;
        setPreview(canvas.toDataURL("image/jpeg", 0.6));
        setReady(true);
      }, "image/jpeg", 0.86);
    }, 120);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, zoom, pos]);

  const p = clamp(pos);

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div
        ref={boxRef}
        className="relative shrink-0 touch-none overflow-hidden rounded-2xl border border-white/15 bg-black/40 select-none"
        style={{ width: BOX, height: BOX, cursor: img ? "grab" : "default" }}
        onPointerDown={(e) => {
          if (!img) return;
          (e.target as Element).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, px: p.x, py: p.y };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          setPos(clamp({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y }));
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        {img ? (
          <img
            src={img.src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={{ width: w, height: h, left: BOX / 2 - w / 2 + p.x, top: BOX / 2 - h / 2 + p.y }}
          />
        ) : current ? (
          <img src={current} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full w-full place-items-center text-center text-sm text-slate-500">No picture yet</div>
        )}
        {/* The circle shows how it looks around the site. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-white/40" style={{ boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.45)" }} />
      </div>

      <div className="min-w-[220px] flex-1 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>{current || img ? "Choose another photo" : "Choose a photo"}</button>
          {img ? <button type="button" className="btn-secondary" onClick={() => { setImg(null); setPreview(null); setReady(false); if (outRef.current) outRef.current.value = ""; }}>Cancel</button> : null}
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <input ref={outRef} type="file" name="avatar" className="hidden" aria-hidden tabIndex={-1} />
        {img ? (
          <label className="block text-sm text-slate-300">
            Zoom
            <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="mt-1 block w-full accent-[var(--color-accent)]" />
          </label>
        ) : null}
        <p className="text-xs text-slate-400">{img ? "Drag the photo to place it. The circle is what people see." : "JPG, PNG or WebP up to 8 MB. You'll crop it to a square next."}</p>
        {error ? <p className="text-xs text-rose-300">{error}</p> : null}
        {img && saveAction ? (
          <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
            <SubmitButton formAction={saveAction} formNoValidate disabled={!ready} className="btn px-5" doneLabel="Saved">
              <span className="inline-flex items-center gap-2">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
                Save photo
              </span>
            </SubmitButton>
            {preview ? (
              <span className="flex items-center gap-2 text-xs text-slate-400">
                <img src={preview} alt="" className="h-9 w-9 rounded-full object-cover ring-1 ring-white/20" /> How it looks for {name}
              </span>
            ) : <span className="text-xs text-slate-400">Getting your photo ready…</span>}
          </div>
        ) : null}
      </div>
    </div>
  );
}
