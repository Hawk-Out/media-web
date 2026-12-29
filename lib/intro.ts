// Shared by the logo intro (components/intro/IntroReveal.tsx), the root layout and the 3D scene.
// Kept in a plain module so server components get the real strings.

export const INTRO_KEY = "umrt-intro-seen";
export const INTRO_DONE_EVENT = "umrt:intro-done";
export const INTRO_FAILSAFE_MS = 8000;

// Runs in <head> while the HTML is still being parsed, before anything paints. On the landing
// page it decides whether the intro plays (first visit this browser session, motion allowed):
// `intro-playing` pauses the hero's entrance and the 3D scene; `intro-skip` hides the overlay
// at once for returning visitors. A timer clears `intro-playing` in case JavaScript fails later.
export const INTRO_BOOT = `(function(){try{if(location.pathname!=="/welcome")return;var d=document.documentElement;var seen=sessionStorage.getItem("${INTRO_KEY}");var rm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;if(seen||rm){d.classList.add("intro-skip")}else{d.classList.add("intro-playing");setTimeout(function(){d.classList.remove("intro-playing")},${INTRO_FAILSAFE_MS})}}catch(e){}})();`;
