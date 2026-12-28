-- CreateEnum
CREATE TYPE "VerificationJobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "verification_jobs" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "requestedById" UUID NOT NULL,
    "status" "VerificationJobStatus" NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "report" JSONB,
    "errorCode" TEXT,
    "durationMs" INTEGER,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "lockedUntil" TIMESTAMP(3),
    "lockToken" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "verification_jobs_status_availableAt_idx" ON "verification_jobs"("status", "availableAt");

-- CreateIndex
CREATE INDEX "verification_jobs_organizationId_applicationId_idx" ON "verification_jobs"("organizationId", "applicationId");

-- CreateIndex
CREATE INDEX "verification_jobs_status_lockedUntil_idx" ON "verification_jobs"("status", "lockedUntil");

-- AddForeignKey
ALTER TABLE "verification_jobs" ADD CONSTRAINT "verification_jobs_applicationId_organizationId_fkey" FOREIGN KEY ("applicationId", "organizationId") REFERENCES "scholarship_applications"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_jobs" ADD CONSTRAINT "verification_jobs_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
