/*
  Warnings:

  - A unique constraint covering the columns `[id,organizationId]` on the table `scholarship_applications` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateTable
CREATE TABLE "application_documents" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "documentType" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "extractedData" JSONB,
    "extractedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "application_documents_storageKey_key" ON "application_documents"("storageKey");

-- CreateIndex
CREATE INDEX "application_documents_organizationId_applicationId_idx" ON "application_documents"("organizationId", "applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "application_documents_applicationId_documentType_key" ON "application_documents"("applicationId", "documentType");

-- CreateIndex
CREATE UNIQUE INDEX "scholarship_applications_id_organizationId_key" ON "scholarship_applications"("id", "organizationId");

-- AddForeignKey
ALTER TABLE "application_documents" ADD CONSTRAINT "application_documents_applicationId_organizationId_fkey" FOREIGN KEY ("applicationId", "organizationId") REFERENCES "scholarship_applications"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
