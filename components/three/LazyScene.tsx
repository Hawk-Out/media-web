"use client";

import dynamic from "next/dynamic";

/**
 * The 3D Mars scene, loaded in its own file after the page's text and buttons, so the landing page
 * shows and answers clicks right away while three.js downloads. Only the landing page uses it.
 */
const Scene = dynamic(() => import("./Scene"), { ssr: false });

export default function LazyScene(props: React.ComponentProps<typeof Scene>) {
  return <Scene {...props} />;
}
