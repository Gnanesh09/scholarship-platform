/*
  Warnings:

  - A unique constraint covering the columns `[id,organizationId]` on the table `api_keys` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateTable
CREATE TABLE "api_usage_events" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "apiKeyId" UUID NOT NULL,
    "requestId" TEXT,
    "traceId" TEXT,
    "method" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_usage_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "api_usage_events_organizationId_createdAt_idx" ON "api_usage_events"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "api_usage_events_apiKeyId_createdAt_idx" ON "api_usage_events"("apiKeyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "api_keys_id_organizationId_key" ON "api_keys"("id", "organizationId");

-- AddForeignKey
ALTER TABLE "api_usage_events" ADD CONSTRAINT "api_usage_events_apiKeyId_organizationId_fkey" FOREIGN KEY ("apiKeyId", "organizationId") REFERENCES "api_keys"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
