"use client";

import { usePathname } from "next/navigation";

/**
 * Wraps every page and re-mounts on each navigation, so moving between Dashboard, Members,
 * Components and the rest fades in softly instead of snapping. The landing page has its own
 * entrance, so it is left alone.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/welcome") return <>{children}</>;
  return <div className="animate-page-in">{children}</div>;
}
