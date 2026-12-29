import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import EventForm from "@/components/EventForm";
import Flash from "@/components/Flash";
import { deleteEvent } from "@/app/actions/events";
import SubmitButton from "@/components/SubmitButton";

const ERRORS: Record<string, string> = {
  missing: "Please fill in the title, type and start time.",
  end: "The end time must be after the start time.",
};

export default async function EditEventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requirePerm("postEvents");
  const { id } = await params;
  const sp = await searchParams;
  const event = await db.event.findUnique({ where: { id } });
  if (!event) notFound();
  return (
    <div className="space-y-4">
      <h1 className="h1">Edit {event.title}</h1>
      <Flash error={sp.error ? ERRORS[sp.error] : null} />
      <EventForm event={event} />
      {viewer.perms.admin ? (
        <form action={deleteEvent} className="max-w-2xl">
          <input type="hidden" name="id" value={event.id} />
          <SubmitButton className="btn-danger" doneLabel="Deleted" confirmText={`Delete "${event.title}"? Its attendance, ratings and calendar entry go too. This can't be undone.`}>Delete this event</SubmitButton>
          <p className="muted mt-1">This also removes its attendance and ratings, and the Google Calendar entry. Only admins can delete.</p>
        </form>
      ) : null}
    </div>
  );
}
