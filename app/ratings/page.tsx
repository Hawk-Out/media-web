import { redirect } from "next/navigation";

// Ratings now live in Members. Old links (e.g. /ratings?member=…) land on that person.
export default async function RatingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  redirect(sp.member ? `/members?tab=team&member=${encodeURIComponent(sp.member)}#member` : "/members?tab=ratings");
}
