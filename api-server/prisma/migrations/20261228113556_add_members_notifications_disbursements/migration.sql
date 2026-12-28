-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('MEMBER_ADDED', 'ROLE_CHANGED', 'MEMBER_REMOVED', 'APPLICATION_APPROVED', 'APPLICATION_REJECTED', 'INFORMATION_REQUIRED', 'DISBURSEMENT_RECORDED', 'SYSTEM');

-- CreateEnum
CREATE TYPE "DisbursementStatus" AS ENUM ('PENDING', 'PAID', 'FAILED');

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disbursements" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "recordedById" UUID NOT NULL,
    "amountPaise" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "DisbursementStatus" NOT NULL DEFAULT 'PENDING',
    "transactionReference" TEXT,
    "remarks" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "disbursements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_userId_isRead_createdAt_idx" ON "notifications"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "disbursements_applicationId_key" ON "disbursements"("applicationId");

-- CreateIndex
CREATE INDEX "disbursements_organizationId_status_idx" ON "disbursements"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "disbursements_applicationId_organizationId_key" ON "disbursements"("applicationId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "disbursements_organizationId_transactionReference_key" ON "disbursements"("organizationId", "transactionReference");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disbursements" ADD CONSTRAINT "disbursements_applicationId_organizationId_fkey" FOREIGN KEY ("applicationId", "organizationId") REFERENCES "scholarship_applications"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disbursements" ADD CONSTRAINT "disbursements_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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