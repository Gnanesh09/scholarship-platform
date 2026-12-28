-- CreateEnum
CREATE TYPE "ReviewDecision" AS ENUM ('APPROVED', 'REJECTED', 'NEEDS_INFORMATION');

-- AlterTable
ALTER TABLE "scholarship_applications" ADD COLUMN     "awardedPaise" BIGINT;

-- AlterTable
ALTER TABLE "scholarship_campaigns" ADD COLUMN     "allocatedPaise" BIGINT NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "application_reviews" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "decision" "ReviewDecision" NOT NULL,
    "remarks" TEXT NOT NULL,
    "awardedPaise" BIGINT,
    "previousStatus" "ApplicationStatus" NOT NULL,
    "newStatus" "ApplicationStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "application_reviews_organizationId_applicationId_idx" ON "application_reviews"("organizationId", "applicationId");

-- CreateIndex
CREATE INDEX "application_reviews_reviewerId_idx" ON "application_reviews"("reviewerId");

-- AddForeignKey
ALTER TABLE "application_reviews" ADD CONSTRAINT "application_reviews_applicationId_organizationId_fkey" FOREIGN KEY ("applicationId", "organizationId") REFERENCES "scholarship_applications"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_reviews" ADD CONSTRAINT "application_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "scholarship_campaigns"
ADD CONSTRAINT "valid_campaign_allocation"
CHECK (
  "allocatedPaise" >= 0
  AND "allocatedPaise" <= "budgetPaise"
);

ALTER TABLE "scholarship_applications"
ADD CONSTRAINT "positive_scholarship_award"
CHECK (
  "awardedPaise" IS NULL
  OR "awardedPaise" > 0
);