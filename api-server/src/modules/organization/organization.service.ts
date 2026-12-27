import { prisma } from "../../database/client";
import { traceOperation } from "../../observability/trace-operation";

interface RegisterOrganizationInput {
  organizationName: string;
  slug: string;
  name: string;
  email: string;
  password: string;
}

export async function registerOrganization(input: RegisterOrganizationInput) {
  return traceOperation("organization.register", async () => {
    const passwordHash = await traceOperation("auth.hashPassword", () =>
      Bun.password.hash(input.password, {
        algorithm: "argon2id",
      }),
    );

    return traceOperation("database.registerOrganization", () =>
      prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: input.name,
            email: input.email,
            passwordHash,
          },

          select: {
            id: true,
            name: true,
            email: true,
          },
        });

        const organization = await tx.organization.create({
          data: {
            name: input.organizationName,
            slug: input.slug,
          },
        });

        const membership = await tx.organizationMember.create({
          data: {
            userId: user.id,
            organizationId: organization.id,
            role: "OWNER",
          },

          select: {
            role: true,
          },
        });

        return {
          user,
          organization,
          membership,
        };
      }),
    );
  });
}

export async function getOrganizationMembers(organizationId: string) {
  return traceOperation("organization.getMembers", async () => {
    const members = await prisma.organizationMember.findMany({
      where: {
        organizationId,
      },

      select: {
        id: true,
        role: true,
        createdAt: true,

        user: {
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
          },
        },
      },

      orderBy: [{ createdAt: "desc" }, { id: "desc" }],

      take: 50,
    });

    return members;
  });
}
