export default function Flash({ error, ok }: { error?: string | null; ok?: string | null }) {
  if (error) return <p role="alert" className="flash-in mb-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>;
  if (ok) return <p role="status" className="flash-in mb-4 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">{ok}</p>;
  return null;
}
