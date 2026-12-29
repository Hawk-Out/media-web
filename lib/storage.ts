import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { demoMode } from "./demo";

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 4 * 1024 * 1024;

/** Saves a photo (component or profile picture) and returns its public URL.
 *  Uses Vercel Blob when BLOB_READ_WRITE_TOKEN is set. Without it, and only
 *  outside production, the file goes to public/uploads for local testing.
 *  In demo mode the picture is kept in memory with the sample data (a data URL). */
export async function savePhoto(file: File, folder: "components" | "avatars" = "components", maxBytes = MAX_BYTES): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error("Please upload a JPG, PNG, WebP or GIF image.");
  if (file.size > maxBytes) throw new Error(`Photos must be ${Math.round(maxBytes / 1024 / 1024)} MB or smaller.`);
  if (demoMode()) {
    return `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  }
  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const name = `${folder}/${randomUUID()}.${ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob"); // loaded only when a photo is uploaded
    const blob = await put(name, file, { access: "public", contentType: file.type });
    return blob.url;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Photo storage is not set up. Add a Vercel Blob store to the project.");
  }
  const dir = path.join(process.cwd(), "public", "uploads", folder);
  await mkdir(dir, { recursive: true });
  const fileName = name.split("/")[1];
  await writeFile(path.join(dir, fileName), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${folder}/${fileName}`;
}
