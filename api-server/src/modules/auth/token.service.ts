import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { env } from "../../config/env";

const secret = Buffer.from(env.JWT_SECRET, "hex");

const issuer = "scholarship-platform";
const audience = "scholarship-api";

export async function generateAccessToken(userId: string) {
  return new SignJWT({})
    .setProtectedHeader({
      alg: "HS256",
      typ: "JWT",
    })
    .setSubject(userId)
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(secret);
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, secret, {
    algorithms: ["HS256"],
    issuer,
    audience,
    requiredClaims: ["sub", "iat", "exp"],
  });

  return z.string().uuid().parse(payload.sub);
}
