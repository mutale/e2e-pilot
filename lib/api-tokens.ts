import { randomBytes, createHash } from "crypto";

/**
 * Generate a new API token.
 * Returns the raw token (shown once to the user) and its SHA-256 hash (stored in DB).
 */
export function generateToken(): { token: string; hash: string } {
  const token = `e2e_${randomBytes(32).toString("hex")}`;
  const hash = hashToken(token);
  return { token, hash };
}

/**
 * Hash a raw API token for storage/lookup.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
