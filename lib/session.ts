import { SignJWT, jwtVerify } from "jose";
import { demoMode } from "./demo";

export const SESSION_COOKIE = "tw_session";
export const SESSION_DAYS = 30;

export type SessionPayload = { sub: string; admin?: boolean };

// Only used in demo mode when .env has no SESSION_SECRET, so the demo runs with no setup at all.
const DEMO_SECRET = "umrt-demo-mode-only-secret-not-for-the-real-site-0001";

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET || (demoMode() ? DEMO_SECRET : undefined);
  if (!s || s.length < 32) throw new Error("SESSION_SECRET is missing or too short.");
  return new TextEncoder().encode(s);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ admin: payload.admin === true })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string") return null;
    return { sub: payload.sub, admin: payload.admin === true };
  } catch {
    return null;
  }
}
