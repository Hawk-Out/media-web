import { redirect } from "next/navigation";

// The to-buy list is now part of the Components page. Old links land on that section.
export default function NeededPage() {
  redirect("/components#requests");
}
