import type { Event } from "@prisma/client";
import { EVENT_KINDS, KIND_STYLE, eventKind } from "@/lib/labels";
import { toLocalInput } from "@/lib/dates";
import { saveEvent } from "@/app/actions/events";

export default function EventForm({ event }: { event?: Event }) {
  const current = event ? eventKind(event.type) : "Test";
  return (
    <form action={saveEvent} className="card max-w-2xl space-y-4">
      {event ? <input type="hidden" name="id" value={event.id} /> : null}
      <div>
        <label className="label" htmlFor="title">Title</label>
        <input id="title" name="title" required maxLength={150} defaultValue={event?.title} placeholder="e.g. Line-follow autonomous run" className="input" />
      </div>
      <fieldset>
        <legend className="label">Type</legend>
        <div className="grid grid-cols-2 gap-3">
          {EVENT_KINDS.map((k) => {
            const st = KIND_STYLE[k.kind];
            return (
              <label key={k.value} className={`group relative flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 transition-colors duration-200 hover:bg-white/[0.06] has-[:checked]:border-transparent has-[:checked]:bg-gradient-to-br has-[:checked]:to-transparent has-[:checked]:ring-2 ${st.soft} ${st.picked}`}>
                <input type="radio" name="type" value={k.value} required defaultChecked={current === k.kind} className="peer sr-only" />
                <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${st.dot} ring-4 ring-white/5`} />
                <span>
                  <span className="block font-display text-base font-semibold text-white">{k.kind}</span>
                  <span className="block text-xs text-slate-400">{k.hint}</span>
                </span>
                <span aria-hidden className="absolute top-3 right-3 grid h-5 w-5 place-items-center rounded-full border border-white/20 text-[11px] text-transparent transition peer-checked:border-transparent peer-checked:bg-white peer-checked:text-slate-900">✓</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="startsAt">Starts</label>
          <input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={toLocalInput(event?.startsAt)} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="endsAt">Ends (optional)</label>
          <input id="endsAt" name="endsAt" type="datetime-local" defaultValue={toLocalInput(event?.endsAt)} className="input" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="location">Place</label>
        <input id="location" name="location" maxLength={200} defaultValue={event?.location ?? ""} placeholder="e.g. Robotics lab, level 2" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="instructions">Instructions</label>
        <textarea id="instructions" name="instructions" rows={6} maxLength={5000} defaultValue={event?.instructions ?? ""} placeholder="What to bring, what to prepare, who leads" className="input" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="notify" defaultChecked={!event} />
        Notify everyone (email and the bell) about this {event ? "change" : "event"}
      </label>
      <button className="btn">{event ? "Save changes" : "Post event"}</button>
    </form>
  );
}
