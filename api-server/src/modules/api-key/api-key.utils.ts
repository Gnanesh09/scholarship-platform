import { randomBytes, createHash } from "node:crypto";

export function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

export function generateApiKey() {
  const secret = randomBytes(32).toString("base64url");

  const apiKey = `sch_${secret}`;

  return {
    apiKey,
    prefix: apiKey.slice(0, 12),
    keyHash: hashApiKey(apiKey),
  };
}
