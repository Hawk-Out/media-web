"use client";

import { usePathname } from "next/navigation";

// The sign-in pages fill the whole screen (components/AuthShell.tsx).
const AUTH_PATHS = ["/login", "/signup", "/pending", "/admin-login"];

/** Picks the page frame from the current address. The root layout isn't drawn again when
 *  you move between pages, so this has to happen on the client: otherwise a page keeps the
 *  frame of the page you came from (e.g. the landing page losing its centred column after
 *  "← Home" on a sign-in page). `nav` is the dock, only given to approved people. */
export default function AppFrame({ nav, children }: { nav: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  const auth = AUTH_PATHS.some((p) => path === p || path.startsWith(p + "/"));
  if (nav && !auth && path !== "/welcome") {
    return (
      // `app-shell` scopes light mode (app/globals.css): the landing and sign-in pages stay dark.
      <div className="app-shell lg:pl-[88px]">
        {nav}
        <main className="mx-auto max-w-6xl px-4 pt-4 pb-[110px] sm:px-6 lg:pb-10">{children}</main>
      </div>
    );
  }
  if (auth) return <main>{children}</main>;
  return <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>;
}
