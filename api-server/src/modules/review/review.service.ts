import { prisma } from "../../database/client";

import { traceOperation } from "../../observability/trace-operation";

import type { ReviewInput } from "../../api/v1/schemas/review.schema";

// --------------------------------------------------
// Retrieve complete application review information
// --------------------------------------------------

export async function getApplicationReview(
  organizationId: string,
  applicationId: string,
) {
  return traceOperation("review.getApplication", async () => {
    const application = await prisma.scholarshipApplication.findFirst({
      where: {
        id: applicationId,
        organizationId,
      },

      select: {
        id: true,
        applicantName: true,
        applicantEmail: true,
        applicationData: true,
        status: true,
        awardedPaise: true,
        submittedAt: true,

        campaign: {
          select: {
            id: true,
            title: true,
            budgetPaise: true,
            allocatedPaise: true,
            eligibilityRules: true,
            requiredDocuments: true,
          },
        },

        documents: {
          select: {
            id: true,
            documentType: true,
            extractedData: true,
            extractedAt: true,
            createdAt: true,
          },
        },

        verificationJobs: {
          orderBy: {
            createdAt: "desc",
          },

          take: 1,

          select: {
            id: true,
            status: true,
            report: true,
            errorCode: true,
            completedAt: true,
          },
        },
      },
    });

    if (!application) {
      return null;
    }

    return {
      ...application,

      awardedPaise: application.awardedPaise?.toString() ?? null,

      campaign: {
        ...application.campaign,

        budgetPaise: application.campaign.budgetPaise.toString(),

        allocatedPaise: application.campaign.allocatedPaise.toString(),

        remainingPaise: (
          application.campaign.budgetPaise - application.campaign.allocatedPaise
        ).toString(),
      },
    };
  });
}

// --------------------------------------------------
// Application decision
// --------------------------------------------------

export async function decideApplication(
  organizationId: string,
  applicationId: string,
  reviewerId: string,
  input: ReviewInput,
) {
  return traceOperation("review.decision", async () => {
    return prisma.$transaction(async (tx) => {
      const application = await tx.scholarshipApplication.findFirst({
        where: {
          id: applicationId,
          organizationId,
        },

        select: {
          id: true,
          status: true,
          campaignId: true,
          updatedAt: true,

          campaign: {
            select: {
              budgetPaise: true,
              status: true,
              requiredDocuments: true,
            },
          },

          documents: {
            select: {
              documentType: true,
            },
          },
        },
      });

      if (!application) {
        return { kind: "NOT_FOUND" } as const;
      }

      if (application.status !== "REVIEW_REQUIRED") {
        return { kind: "INVALID_STATUS" } as const;
      }

      if (
        application.campaign.status !== "OPEN" &&
        application.campaign.status !== "CLOSED"
      ) {
        return { kind: "CAMPAIGN_INACTIVE" } as const;
      }

      const amount =
        input.decision === "APPROVED" ? BigInt(input.awardedPaise) : null;

      if (input.decision === "APPROVED") {
        const uploaded = new Set(
          application.documents.map((document) => document.documentType),
        );

        const missing = application.campaign.requiredDocuments.filter(
          (type) => !uploaded.has(type),
        );

        if (missing.length > 0) {
          return {
            kind: "MISSING_DOCUMENTS",
            missing,
          } as const;
        }
      }

      // Acquire the application decision atomically.

      const updated = await tx.scholarshipApplication.updateMany({
        where: {
          id: applicationId,
          organizationId,
          status: "REVIEW_REQUIRED",
          updatedAt: application.updatedAt,
        },

        data: {
          status: input.decision,
          awardedPaise: amount,
        },
      });

      if (updated.count !== 1) {
        throw new ReviewConflictError("ALREADY_REVIEWED");
      }

      // Reserve budget only for approved applications.

      if (amount !== null) {
        const budget = application.campaign.budgetPaise;

        if (amount > budget) {
          throw new ReviewConflictError("INSUFFICIENT_BUDGET");
        }

        const allocation = await tx.scholarshipCampaign.updateMany({
          where: {
            id: application.campaignId,
            organizationId,

            status: {
              in: ["OPEN", "CLOSED"],
            },

            budgetPaise: budget,

            allocatedPaise: {
              lte: budget - amount,
            },
          },

          data: {
            allocatedPaise: {
              increment: amount,
            },
          },
        });

        if (allocation.count !== 1) {
          throw new ReviewConflictError("BUDGET_UNAVAILABLE");
        }
      }

      // Preserve decision history.

      const review = await tx.applicationReview.create({
        data: {
          organizationId,
          applicationId,
          reviewerId,

          decision: input.decision,
          remarks: input.remarks,

          awardedPaise: amount,

          previousStatus: application.status,
          newStatus: input.decision,
        },

        select: {
          id: true,
          applicationId: true,
          decision: true,
          remarks: true,
          awardedPaise: true,
          createdAt: true,
        },
      });

      return {
        kind: "SUCCESS",

        data: {
          ...review,

          awardedPaise: review.awardedPaise?.toString() ?? null,
        },
      } as const;
    });
  });
}

// --------------------------------------------------
// Review history
// --------------------------------------------------

export async function getReviewHistory(
  organizationId: string,
  applicationId: string,
) {
  return traceOperation("review.history", async () => {
    const reviews = await prisma.applicationReview.findMany({
      where: {
        organizationId,
        applicationId,
      },

      orderBy: {
        createdAt: "desc",
      },

      take: 50,

      select: {
        id: true,
        decision: true,
        remarks: true,
        awardedPaise: true,
        previousStatus: true,
        newStatus: true,
        createdAt: true,

        reviewer: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return reviews.map((review) => ({
      ...review,

      awardedPaise: review.awardedPaise?.toString() ?? null,
    }));
  });
}

// --------------------------------------------------
// Campaign budget
// --------------------------------------------------

export async function getCampaignBudget(
  organizationId: string,
  campaignId: string,
) {
  return traceOperation("campaign.budget", async () => {
    const campaign = await prisma.scholarshipCampaign.findFirst({
      where: {
        id: campaignId,
        organizationId,
      },

      select: {
        id: true,
        title: true,
        currency: true,
        budgetPaise: true,
        allocatedPaise: true,

        _count: {
          select: {
            applications: {
              where: {
                status: "APPROVED",
              },
            },
          },
        },
      },
    });

    if (!campaign) {
      return null;
    }

    const remaining = campaign.budgetPaise - campaign.allocatedPaise;

    const utilization =
      campaign.budgetPaise > 0n
        ? Number((campaign.allocatedPaise * 10000n) / campaign.budgetPaise) /
          100
        : 0;

    return {
      campaignId: campaign.id,
      title: campaign.title,
      currency: campaign.currency,

      budgetPaise: campaign.budgetPaise.toString(),

      allocatedPaise: campaign.allocatedPaise.toString(),

      remainingPaise: remaining.toString(),

      utilizationPercentage: utilization,

      approvedApplications: campaign._count.applications,
    };
  });
}

// --------------------------------------------------
// Custom domain error
// --------------------------------------------------

export class ReviewConflictError extends Error {
  constructor(public readonly code: string) {
    super(code);

    this.name = "ReviewConflictError";
  }
}
