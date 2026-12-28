import { prisma } from "../../database/client";
import { traceOperation } from "../../observability/trace-operation";
import type { ApplicationStatus } from "../../generated/prisma/client";
import type {
  CreateCampaignInput,
  SubmitApplicationInput,
} from "../../api/v1/schemas/scholarship.schema";

function serializeCampaign<T extends { budgetPaise: bigint }>(campaign: T) {
  return {
    ...campaign,
    budgetPaise: campaign.budgetPaise.toString(),
  };
}

export async function createCampaign(
  organizationId: string,
  userId: string,
  input: CreateCampaignInput,
) {
  return traceOperation("campaign.create", async () => {
    const campaign = await prisma.scholarshipCampaign.create({
      data: {
        organizationId,
        createdById: userId,

        title: input.title,
        description: input.description,

        budgetPaise: BigInt(input.budgetPaise),
        currency: "INR",

        eligibilityRules: input.eligibilityRules,
        requiredDocuments: input.requiredDocuments,

        opensAt: new Date(input.opensAt),
        closesAt: new Date(input.closesAt),

        status: "DRAFT",
      },
    });

    return serializeCampaign(campaign);
  });
}

export async function listCampaigns(organizationId: string) {
  return traceOperation("campaign.list", async () => {
    const campaigns = await prisma.scholarshipCampaign.findMany({
      where: { organizationId },

      orderBy: [{ createdAt: "desc" }, { id: "desc" }],

      take: 50,
    });

    return campaigns.map(serializeCampaign);
  });
}

export async function updateCampaignStatus(
  organizationId: string,
  campaignId: string,
  status: "OPEN" | "CLOSED",
) {
  return traceOperation("campaign.updateStatus", async () => {
    const campaign = await prisma.scholarshipCampaign.findFirst({
      where: {
        id: campaignId,
        organizationId,
      },

      select: {
        id: true,
        status: true,
        closesAt: true,
      },
    });

    if (!campaign) {
      return { kind: "NOT_FOUND" } as const;
    }

    const expectedStatus = status === "OPEN" ? "DRAFT" : "OPEN";

    if (campaign.status !== expectedStatus) {
      return { kind: "INVALID_TRANSITION" } as const;
    }

    if (status === "OPEN" && campaign.closesAt <= new Date()) {
      return { kind: "INVALID_TRANSITION" } as const;
    }

    const result = await prisma.scholarshipCampaign.updateMany({
      where: {
        id: campaignId,
        organizationId,
        status: expectedStatus,

        ...(status === "OPEN" ? { closesAt: { gt: new Date() } } : {}),
      },

      data: { status },
    });

    if (result.count === 0) {
      return { kind: "INVALID_TRANSITION" } as const;
    }

    return {
      kind: "SUCCESS",
      data: {
        id: campaignId,
        status,
      },
    } as const;
  });
}

export async function submitApplication(
  organizationId: string,
  campaignId: string,
  input: SubmitApplicationInput,
) {
  return traceOperation("application.submit", async () => {
    return prisma.$transaction(
      async (tx) => {
        const campaign = await tx.scholarshipCampaign.findFirst({
          where: {
            id: campaignId,
            organizationId,
          },

          select: {
            id: true,
            status: true,
            opensAt: true,
            closesAt: true,
          },
        });

        if (!campaign) {
          return { kind: "NOT_FOUND" } as const;
        }

        const now = new Date();

        if (
          campaign.status !== "OPEN" ||
          now < campaign.opensAt ||
          now >= campaign.closesAt
        ) {
          return { kind: "CAMPAIGN_NOT_OPEN" } as const;
        }

        const application = await tx.scholarshipApplication.create({
          data: {
            organizationId,
            campaignId,

            applicantName: input.applicantName,
            applicantEmail: input.applicantEmail,
            applicationData: input.applicationData,

            status: "SUBMITTED",
          },

          select: {
            id: true,
            campaignId: true,
            status: true,
            submittedAt: true,
          },
        });

        return {
          kind: "SUCCESS",
          data: application,
        } as const;
      },
      {
        isolationLevel: "Serializable",
      },
    );
  });
}

export async function getApplication(
  organizationId: string,
  applicationId: string,
) {
  return traceOperation("application.get", async () => {
    return prisma.scholarshipApplication.findFirst({
      where: {
        id: applicationId,
        organizationId,
      },

      select: {
        id: true,
        campaignId: true,
        status: true,
        submittedAt: true,
        updatedAt: true,
      },
    });
  });
}

export async function listApplications(
  organizationId: string,
  page: number,
  limit: number,
  campaignId?: string,
  status?: ApplicationStatus,
) {
  return traceOperation("application.list", async () => {
    const where = {
      organizationId,
      ...(campaignId && { campaignId }),
      ...(status && { status }),
    };

    const [applications, total] = await prisma.$transaction([
      prisma.scholarshipApplication.findMany({
        where,

        skip: (page - 1) * limit,
        take: limit,

        orderBy: [{ submittedAt: "desc" }, { id: "desc" }],

        select: {
          id: true,
          applicantName: true,
          applicantEmail: true,
          status: true,
          submittedAt: true,

          campaign: {
            select: {
              id: true,
              title: true,
            },
          },

          _count: {
            select: {
              documents: true,
            },
          },
        },
      }),

      prisma.scholarshipApplication.count({
        where,
      }),
    ]);

    return {
      applications,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  });
}
