import { prisma } from "../../database/client";

import { traceOperation } from "../../observability/trace-operation";

function serialize<T extends { amountPaise: bigint }>(record: T) {
  return {
    ...record,
    amountPaise: record.amountPaise.toString(),
  };
}

export async function createDisbursement(
  organizationId: string,
  applicationId: string,
  userId: string,
) {
  return traceOperation("disbursement.create", async () => {
    return prisma.$transaction(async (tx) => {
      const application = await tx.scholarshipApplication.findFirst({
        where: {
          id: applicationId,
          organizationId,
          status: "APPROVED",
        },

        select: {
          awardedPaise: true,

          campaign: {
            select: {
              currency: true,
            },
          },
        },
      });

      if (
        !application ||
        !application.awardedPaise ||
        application.awardedPaise <= 0n
      ) {
        return null;
      }

      const record = await tx.disbursement.create({
        data: {
          organizationId,
          applicationId,
          recordedById: userId,

          amountPaise: application.awardedPaise,
          currency: application.campaign.currency,

          status: "PENDING",
        },
      });

      return serialize(record);
    });
  });
}

export async function listDisbursements(organizationId: string) {
  return traceOperation("disbursement.list", async () => {
    const records = await prisma.disbursement.findMany({
      where: {
        organizationId,
      },

      orderBy: {
        createdAt: "desc",
      },

      take: 100,
    });

    return records.map(serialize);
  });
}

export async function updateDisbursement(
  organizationId: string,
  disbursementId: string,
  userId: string,
  input: {
    status: "PAID" | "FAILED" | "PENDING";
    transactionReference?: string | undefined;
    remarks: string;
  },
) {
  return traceOperation("disbursement.update", async () => {
    return prisma.$transaction(async (tx) => {
      const expectedStatus = input.status === "PENDING" ? "FAILED" : "PENDING";

      const updated = await tx.disbursement.updateMany({
        where: {
          id: disbursementId,
          organizationId,
          status: expectedStatus,
        },

        data: {
          status: input.status,
          recordedById: userId,

          transactionReference:
            input.status === "PAID"
              ? (input.transactionReference ?? null)
              : null,

          remarks: input.remarks,

          paidAt: input.status === "PAID" ? new Date() : null,
        },
      });

      if (updated.count !== 1) {
        return null;
      }

      const record = await tx.disbursement.findFirstOrThrow({
        where: {
          id: disbursementId,
          organizationId,
        },
      });

      await tx.notification.create({
        data: {
          userId,
          type: "DISBURSEMENT_RECORDED",
          title: "Disbursement updated",
          message: `Payment status changed to ${input.status}.`,
        },
      });

      return serialize(record);
    });
  });
}

export async function getDisbursementSummary(organizationId: string) {
  const rows = await prisma.disbursement.groupBy({
    by: ["status", "currency"],

    where: {
      organizationId,
    },

    _count: {
      _all: true,
    },

    _sum: {
      amountPaise: true,
    },
  });

  return rows.map((row) => ({
    status: row.status,
    currency: row.currency,
    count: row._count._all,

    amountPaise: (row._sum.amountPaise ?? 0n).toString(),
  }));
}
