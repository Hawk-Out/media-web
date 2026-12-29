/**
 * Shown the moment you click to another page, while it loads. With it, links answer at once and
 * pages can be prefetched up to this point, so moving around feels instant instead of frozen.
 */
export default function Loading() {
  return (
    <div className="skel-wrap space-y-6" aria-busy="true" aria-label="Loading">
      <div className="skel h-9 w-56" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_1fr]">
        <div className="skel h-72" />
        <div className="space-y-4">
          <div className="skel h-32" />
          <div className="skel h-32" />
        </div>
      </div>
      <div className="skel h-24" />
    </div>
  );
}
