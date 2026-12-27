-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('SUBMITTED', 'VERIFYING', 'REVIEW_REQUIRED', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "scholarship_campaigns" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "budgetPaise" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "eligibilityRules" JSONB NOT NULL,
    "requiredDocuments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "opensAt" TIMESTAMP(3) NOT NULL,
    "closesAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scholarship_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scholarship_applications" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "campaignId" UUID NOT NULL,
    "applicantName" TEXT NOT NULL,
    "applicantEmail" TEXT NOT NULL,
    "applicationData" JSONB NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'SUBMITTED',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "scholarship_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "scholarship_campaigns_organizationId_status_idx" ON "scholarship_campaigns"("organizationId", "status");

-- CreateIndex
CREATE INDEX "scholarship_campaigns_organizationId_createdAt_idx" ON "scholarship_campaigns"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "scholarship_campaigns_id_organizationId_key" ON "scholarship_campaigns"("id", "organizationId");

-- CreateIndex
CREATE INDEX "scholarship_applications_organizationId_status_idx" ON "scholarship_applications"("organizationId", "status");

-- CreateIndex
CREATE INDEX "scholarship_applications_campaignId_createdAt_idx" ON "scholarship_applications"("campaignId", "createdAt");

-- AddForeignKey
ALTER TABLE "scholarship_campaigns" ADD CONSTRAINT "scholarship_campaigns_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scholarship_campaigns" ADD CONSTRAINT "scholarship_campaigns_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scholarship_applications" ADD CONSTRAINT "scholarship_applications_campaignId_organizationId_fkey" FOREIGN KEY ("campaignId", "organizationId") REFERENCES "scholarship_campaigns"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
