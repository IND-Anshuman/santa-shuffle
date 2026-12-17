import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const hashOf = (token: string) => createHash("sha256").update(token).digest();

export function newInvite(): { token: string; hash: string } {
  const token = randomBytes(16).toString("base64url");
  return { token, hash: hashOf(token).toString("hex") };
}

export function inviteMatches(token: unknown, hash: string | undefined): boolean {
  if (typeof token !== "string" || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = hashOf(token);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
