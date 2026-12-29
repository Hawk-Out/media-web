import { redirect } from "next/navigation";

// Attendance now lives in Members. Old links and bookmarks land there.
export default function AttendancePage() {
  redirect("/members?tab=attendance");
}
