"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { INTRO_DONE_EVENT } from "@/lib/intro";

/**
 * The 3D Mars scene, loaded in its own file after the page's text and buttons, so the landing page
 * shows and answers clicks right away while three.js downloads. Only the landing page uses it.
 *
 * While the logo intro plays, the scene is not even loaded: setting it up (parsing three.js, building
 * the terrain, compiling its shaders) blocks the main thread for half a second or more on a phone,
 * which froze the intro's first moves. It starts as the intro fades out instead (that fade is a CSS
 * opacity transition, so it stays smooth), and the scene fades in on its own when ready.
 */
const Scene = dynamic(() => import("./Scene"), { ssr: false });

export default function LazyScene(props: React.ComponentProps<typeof Scene>) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!document.documentElement.classList.contains("intro-playing")) {
      setShow(true);
      return;
    }
    const go = () => setShow(true);
    window.addEventListener(INTRO_DONE_EVENT, go, { once: true });
    // INTRO_BOOT clears `intro-playing` on a timer if JavaScript fails later: don't wait past it.
    const failsafe = window.setTimeout(go, 9000);
    return () => {
      window.removeEventListener(INTRO_DONE_EVENT, go);
      window.clearTimeout(failsafe);
    };
  }, []);
  return show ? <Scene {...props} /> : null;
}
