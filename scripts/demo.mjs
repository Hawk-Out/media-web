// `npm run demo`: starts the site in demo mode (sample data in memory, ready-made accounts,
// no database, email or Google setup needed). Works the same on Windows, macOS and Linux.
//
// `npm run demo` runs the development server (Turbopack). It builds each page the first time
// you open it, so the first click on a page can take a second or two; after that it's quick.
// `npm run demo:fast` builds the whole site once and then runs it like the real, deployed site:
// every page is fast from the first click. Use it to judge real speed.
// Add --port 3001 (or any next option) after `npm run demo --` if you need to.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");
const args = process.argv.slice(2);
const fast = args.includes("--fast");
const rest = args.filter((a) => a !== "--fast");

const env = { ...process.env, DEMO_MODE: "1", ...(fast ? { NODE_ENV: "production" } : {}) };
const port = (() => { const i = rest.findIndex((a) => a === "--port" || a === "-p"); return i >= 0 ? rest[i + 1] : process.env.PORT || "3000"; })();

const box = (lines, colour) => {
  const width = Math.max(...lines.map((l) => l.length)) + 4;
  const c = process.stdout.isTTY ? colour : "", r = process.stdout.isTTY ? "\x1b[0m" : "";
  console.log(`\n${c}+${"-".repeat(width)}+`);
  for (const l of lines) console.log(`|  ${l.padEnd(width - 4)}  |`);
  console.log(`+${"-".repeat(width)}+${r}\n`);
};

if (fast) {
  box(["UMRT Media  |  DEMO MODE  |  FAST (production build)", "", "Step 1 of 2: building every page once (about a minute)..."], "\x1b[36m");
  const built = spawnSync(process.execPath, [nextBin, "build"], { stdio: "inherit", env });
  if (built.status !== 0) process.exit(built.status ?? 1);
} else {
  box([
    "UMRT Media  |  DEMO MODE  |  DEV (slow on purpose)",
    "",
    "Dev mode builds each page on first open and checks every change,",
    "so pages take 0.5 to 8 seconds here. That is NOT the real speed.",
    "To test speed and smoothness, stop this (Ctrl+C) and run:",
    "",
    "    npm run demo:fast",
  ], "\x1b[33m");
}
const child = spawn(process.execPath, [nextBin, fast ? "start" : "dev", ...(fast ? [] : ["--turbopack"]), ...rest], { stdio: "inherit", env });
box([
  `UMRT Media is running: ${fast ? "FAST production build (real-site speed)" : "DEV mode (slow, for editing code)"}`,
  "Sample data only, nothing is saved.",
  `Open http://localhost:${port} and use the demo buttons on the sign-in page.`,
], fast ? "\x1b[32m" : "\x1b[33m");
child.on("exit", (code) => process.exit(code ?? 0));
