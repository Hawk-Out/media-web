// Light / dark for the signed-in pages (components/ThemeToggle.tsx). The landing and sign-in
// pages stay dark whatever is picked: the light colours in app/globals.css only apply inside
// `.app-shell`, the frame AppFrame draws for signed-in people.
// Kept in a plain module so the root layout (a server component) gets the real string.

export const THEME_KEY = "umrt-theme";
export type ThemeChoice = "light" | "dark" | "device";

// Runs in <head> before anything paints, so a light page never flashes dark on reload.
// No stored choice means "follow the device".
export const THEME_BOOT = `(function(){try{var c=localStorage.getItem("${THEME_KEY}");var l=c==="light"||(c!=="dark"&&window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches);document.documentElement.dataset.theme=l?"light":"dark"}catch(e){}})();`;
