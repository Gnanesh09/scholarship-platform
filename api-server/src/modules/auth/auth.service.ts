import { prisma } from "../../database/client";
import { traceOperation } from "../../observability/trace-operation";
import { generateAccessToken } from "./token.service";

const dummyPasswordHash = Bun.password.hash(crypto.randomUUID(), {
  algorithm: "argon2id",
});

export async function login(email: string, password: string) {
  return traceOperation("auth.login", async () => {
    const user = await traceOperation("database.findUserByEmail", () =>
      prisma.user.findUnique({
        where: { email },

        select: {
          id: true,
          name: true,
          email: true,
          passwordHash: true,
          isActive: true,
        },
      }),
    );

    const hash = user?.passwordHash ?? (await dummyPasswordHash);

    const validPassword = await traceOperation("auth.verifyPassword", () =>
      Bun.password.verify(password, hash),
    );

    if (!user || !validPassword || !user.isActive) {
      return null;
    }

    const accessToken = await traceOperation("auth.generateAccessToken", () =>
      generateAccessToken(user.id),
    );

    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: 900,

      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  });
}
