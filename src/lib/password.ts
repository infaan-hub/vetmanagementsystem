import bcrypt from "bcryptjs";
import crypto from "node:crypto";

// Passwords migrated from Django are stored as
// "pbkdf2_sha256$<iterations>$<salt>$<base64-hash>". New passwords use bcrypt.
// On a successful legacy login the hash is transparently upgraded to bcrypt.
export function isLegacyHash(hash: string): boolean {
  return hash.startsWith("pbkdf2_sha256$");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

function verifyDjangoPbkdf2(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 4) return false;
  const [, iterationsStr, salt, expectedB64] = parts;
  const iterations = Number.parseInt(iterationsStr, 10);
  if (!iterations || !salt || !expectedB64) return false;
  const computed = crypto.pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const expected = Buffer.from(expectedB64, "base64");
  if (expected.length !== computed.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!stored) return false;
  if (isLegacyHash(stored)) {
    return verifyDjangoPbkdf2(password, stored);
  }
  try {
    return await bcrypt.compare(password, stored);
  } catch {
    return false;
  }
}
