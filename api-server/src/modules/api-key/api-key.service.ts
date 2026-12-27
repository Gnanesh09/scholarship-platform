import { prisma } from "../../database/client";
import { traceOperation } from "../../observability/trace-operation";
import { generateApiKey, hashApiKey } from "./api-key.utils";

const API_KEY_EXPIRY_DAYS = 90;

const metadataSelect = {
  id: true,
  name: true,
  prefix: true,
  organizationId: true,
  createdById: true,
  revokedById: true,
  expiresAt: true,
  lastUsedAt: true,
  revokedAt: true,
  createdAt: true,
} as const;

export async function createApiKey(
  organizationId: string,
  userId: string,
  name: string,
) {
  return traceOperation("apiKey.create", async () => {
    const { apiKey, prefix, keyHash } = generateApiKey();

    const expiresAt = new Date(
      Date.now() + API_KEY_EXPIRY_DAYS * 24 * 60 * 60 * 1000,
    );

    const record = await prisma.apiKey.create({
      data: {
        name,
        prefix,
        keyHash,
        organizationId,
        createdById: userId,
        expiresAt,
      },

      select: metadataSelect,
    });

    return {
      ...record,

      // Returned only during creation
      apiKey,
    };
  });
}

export async function listApiKeys(organizationId: string) {
  return traceOperation("apiKey.list", async () => {
    return prisma.apiKey.findMany({
      where: {
        organizationId,
      },

      select: metadataSelect,

      orderBy: [{ createdAt: "desc" }, { id: "desc" }],

      take: 50,
    });
  });
}

export async function revokeApiKey(
  organizationId: string,
  keyId: string,
  userId: string,
) {
  return traceOperation("apiKey.revoke", async () => {
    const result = await prisma.apiKey.updateMany({
      where: {
        id: keyId,
        organizationId,
        revokedAt: null,
      },

      data: {
        revokedAt: new Date(),
        revokedById: userId,
      },
    });

    if (result.count > 0) {
      return true;
    }

    const existing = await prisma.apiKey.findFirst({
      where: {
        id: keyId,
        organizationId,
      },

      select: {
        id: true,
      },
    });

    return existing !== null;
  });
}

export async function verifyApiKey(rawApiKey: string) {
  return traceOperation("apiKey.verify", async () => {
    const keyHash = hashApiKey(rawApiKey);

    const key = await prisma.apiKey.findUnique({
      where: {
        keyHash,
      },

      select: {
        id: true,
        organizationId: true,
        expiresAt: true,
        revokedAt: true,
        lastUsedAt: true,

        organization: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!key) {
      return null;
    }

    const now = new Date();

    // Revoked API key
    if (key.revokedAt !== null) {
      return null;
    }

    // Expired API key
    if (key.expiresAt <= now) {
      return null;
    }

    // Suspended organization
    if (key.organization.status !== "ACTIVE") {
      return null;
    }

    const cutoff = new Date(Date.now() - 60_000);

    // Avoid unnecessary database writes.
    if (!key.lastUsedAt || key.lastUsedAt < cutoff) {
      await traceOperation("apiKey.updateLastUsed", async () => {
        await prisma.apiKey.updateMany({
          where: {
            id: key.id,
            organizationId: key.organizationId,
            revokedAt: null,
            expiresAt: {
              gt: now,
            },
            OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: cutoff } }],
          },

          data: {
            lastUsedAt: now,
          },
        });
      });
    }

    return {
      apiKeyId: key.id,
      organizationId: key.organizationId,
    };
  });
}
