// Makes the value for ADMIN_PASSWORD_HASH.
// Usage: npm run hash-password   (you will be asked for the password)
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline";

const rl = createInterface({ input: process.stdin, output: process.stdout });
rl.question("Admin password (at least 10 characters): ", async (pw) => {
  rl.close();
  if (!pw || pw.length < 10) {
    console.error("Please use at least 10 characters.");
    process.exit(1);
  }
  const hash = await bcrypt.hash(pw, 12);
  // Base64 so the $ signs in the bcrypt hash are not changed by .env loaders.
  const value = Buffer.from(hash, "utf8").toString("base64");
  console.log("\nPut this in ADMIN_PASSWORD_HASH (locally in .env and on Vercel):\n");
  console.log(value + "\n");
});
