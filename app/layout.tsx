import "./globals.css";
import type { Metadata } from "next";
import { Hind_Siliguri, Inter, Space_Grotesk } from "next/font/google";
import { brand } from "@/lib/brand";
import { getViewer } from "@/lib/auth";
import Nav from "@/components/Nav";
import AppFrame from "@/components/AppFrame";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/auth";
import { inbox } from "@/lib/notify";
import { INTRO_BOOT } from "@/lib/intro";
import { THEME_BOOT } from "@/lib/theme";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", display: "swap" });
const bangla = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["500", "600", "700"], variable: "--font-hind", display: "swap" });

export const metadata: Metadata = {
  title: { default: brand.siteName, template: `%s · ${brand.siteName}` },
  description: `${brand.team} ${brand.unit}: shoots, tests, attendance, tasks and gear.`,
  icons: { icon: "/favicon.png", apple: "/brand/logo-192.png" },
};

/** Small counts on the dock icons, only for the people who act on them. */
async function dockBadges(viewer: Viewer) {
  const me = viewer.kind === "user" ? viewer.user.id : "__none__";
  const p = viewer.perms;
  const [signups, review, gear, complaints] = await Promise.all([
    p.admin ? db.user.count({ where: { status: "PENDING", emailVerifiedAt: { not: null } } }) : 0,
    p.manage ? db.task.count({ where: { status: "SUBMITTED_FOR_REVIEW", NOT: { assigneeId: me } } }) : 0,
    p.manage ? db.gearRequest.count({ where: { status: "PENDING" } }) : 0,
    p.readComplaints ? db.complaint.count({ where: { resolved: false } }) : 0,
  ]);
  return { "/members": signups, "/tasks": review, "/components": gear, "/complaints": complaints };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  // The dock is for approved people (and SAR guests, who only get the SAR link). Which pages show it is decided in AppFrame.
  const showNav = viewer && (viewer.kind !== "user" || viewer.user.status === "APPROVED");
  const [badges, mail] = viewer && showNav ? await Promise.all([dockBadges(viewer), inbox(viewer)]) : [{}, { unread: 0, items: [] }];
  return (
    // The intro and theme scripts change <html> before React loads, hence suppressHydrationWarning.
    <html lang="en" className={`${inter.variable} ${grotesk.variable} ${bangla.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT }} />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="min-h-screen font-sans text-slate-100 antialiased">
        <AppFrame nav={showNav ? <Nav viewer={viewer} badges={badges} inbox={mail} /> : null}>{children}</AppFrame>
      </body>
    </html>
  );
}
