import { requirePerm } from "@/lib/auth";
import EventForm from "@/components/EventForm";
import Flash from "@/components/Flash";

const ERRORS: Record<string, string> = {
  missing: "Please fill in the title, type and start time.",
  end: "The end time must be after the start time.",
};

export default async function NewEventPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePerm("postEvents");
  const sp = await searchParams;
  return (
    <div className="space-y-4">
      <h1 className="h1">Post a test or shoot</h1>
      <Flash error={sp.error ? ERRORS[sp.error] : null} />
      <EventForm />
    </div>
  );
}
