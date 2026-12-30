ALTER TABLE "Opportunity"
  ADD COLUMN "externalId" TEXT,
  ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'EUR',
  ADD COLUMN "budgetType" TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN "impliedHourlyRate" DECIMAL(10,2),
  ADD COLUMN "budgetMin" DECIMAL(12,2),
  ADD COLUMN "budgetMax" DECIMAL(12,2),
  ADD COLUMN "clientCountry" TEXT,
  ADD COLUMN "clientRating" DECIMAL(4,2),
  ADD COLUMN "clientHires" INTEGER,
  ADD COLUMN "estimatedHours" DECIMAL(8,2),
  ADD COLUMN "hourlyRateMin" DECIMAL(10,2),
  ADD COLUMN "hourlyRateMax" DECIMAL(10,2),
  ADD COLUMN "scoringConfidence" DECIMAL(5,2),
  ADD COLUMN "scoringVersion" TEXT,
  ADD COLUMN "scoreReason" TEXT,
  ADD COLUMN "scoreRisk" TEXT,
  ADD COLUMN "scoreTags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "lastSeenAt" TIMESTAMP(3),
  ADD COLUMN "lastScoredAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "Opportunity_platform_externalId_key" ON "Opportunity"("platform", "externalId");
CREATE INDEX "Opportunity_fit_createdAt_idx" ON "Opportunity"("fit", "createdAt");

CREATE TABLE "OpportunityScoreHistory" (
  "id" TEXT NOT NULL, "opportunityId" TEXT NOT NULL, "fitScore" INTEGER NOT NULL,
  "confidence" DECIMAL(5,2), "reason" TEXT, "risk" TEXT, "tags" JSONB,
  "estimatedHours" DECIMAL(8,2), "impliedHourlyRate" DECIMAL(10,2),
  "scoringVersion" TEXT NOT NULL, "model" TEXT, "inputHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OpportunityScoreHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OpportunityScoreHistory_opportunityId_createdAt_idx" ON "OpportunityScoreHistory"("opportunityId", "createdAt");
CREATE INDEX "OpportunityScoreHistory_scoringVersion_idx" ON "OpportunityScoreHistory"("scoringVersion");
ALTER TABLE "OpportunityScoreHistory" ADD CONSTRAINT "OpportunityScoreHistory_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "OpportunityStatusHistory" (
  "id" TEXT NOT NULL, "opportunityId" TEXT NOT NULL, "fromStatus" TEXT, "toStatus" TEXT NOT NULL,
  "reason" TEXT, "actor" TEXT NOT NULL DEFAULT 'OWNER',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OpportunityStatusHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OpportunityStatusHistory_opportunityId_createdAt_idx" ON "OpportunityStatusHistory"("opportunityId", "createdAt");
CREATE INDEX "OpportunityStatusHistory_toStatus_createdAt_idx" ON "OpportunityStatusHistory"("toStatus", "createdAt");
ALTER TABLE "OpportunityStatusHistory" ADD CONSTRAINT "OpportunityStatusHistory_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SourceSyncRun" (
  "id" TEXT NOT NULL, "platform" TEXT NOT NULL, "connector" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RUNNING', "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3), "fetchedCount" INTEGER NOT NULL DEFAULT 0,
  "normalizedCount" INTEGER NOT NULL DEFAULT 0, "insertedCount" INTEGER NOT NULL DEFAULT 0,
  "updatedCount" INTEGER NOT NULL DEFAULT 0, "duplicateCount" INTEGER NOT NULL DEFAULT 0,
  "errorCount" INTEGER NOT NULL DEFAULT 0, "errors" JSONB, "estimatedCost" DECIMAL(10,4),
  CONSTRAINT "SourceSyncRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SourceSyncRun_platform_startedAt_idx" ON "SourceSyncRun"("platform", "startedAt");
CREATE INDEX "SourceSyncRun_status_startedAt_idx" ON "SourceSyncRun"("status", "startedAt");

CREATE TABLE "Project" (
  "id" TEXT NOT NULL, "opportunityId" TEXT, "companyId" TEXT, "title" TEXT NOT NULL,
  "scope" TEXT, "currency" TEXT NOT NULL DEFAULT 'EUR', "hourlyRate" DECIMAL(10,2),
  "contractValue" DECIMAL(12,2), "estimatedHours" DECIMAL(8,2), "actualHours" DECIMAL(8,2),
  "status" TEXT NOT NULL DEFAULT 'ACTIVE', "startedAt" TIMESTAMP(3), "endedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Project_opportunityId_key" ON "Project"("opportunityId");
CREATE INDEX "Project_companyId_idx" ON "Project"("companyId");
CREATE INDEX "Project_status_startedAt_idx" ON "Project"("status", "startedAt");
ALTER TABLE "Project" ADD CONSTRAINT "Project_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Project" ADD CONSTRAINT "Project_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "Invoice" (
  "id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "reference" TEXT, "amount" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EUR', "platformFee" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "netAmount" DECIMAL(12,2), "status" TEXT NOT NULL DEFAULT 'PENDING', "issuedAt" TIMESTAMP(3),
  "dueAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Invoice_projectId_status_idx" ON "Invoice"("projectId", "status");
CREATE INDEX "Invoice_issuedAt_idx" ON "Invoice"("issuedAt");
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "Payment" (
  "id" TEXT NOT NULL, "invoiceId" TEXT NOT NULL, "amount" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EUR', "platformFee" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "netAmount" DECIMAL(12,2), "status" TEXT NOT NULL DEFAULT 'RECEIVED', "method" TEXT,
  "externalRef" TEXT, "receivedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Payment_invoiceId_status_idx" ON "Payment"("invoiceId", "status");
CREATE INDEX "Payment_receivedAt_idx" ON "Payment"("receivedAt");
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "CalibrationRun" (
  "id" TEXT NOT NULL, "promptVersion" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'PROPOSED',
  "sampleSize" INTEGER NOT NULL DEFAULT 0, "metrics" JSONB, "changeSummary" TEXT,
  "approvedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CalibrationRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CalibrationRun_createdAt_idx" ON "CalibrationRun"("createdAt");
CREATE INDEX "CalibrationRun_status_idx" ON "CalibrationRun"("status");

CREATE TABLE "RadarSource" (
  "id" TEXT NOT NULL,
  "platform" TEXT NOT NULL,
  "connector" TEXT NOT NULL DEFAULT 'manual',
  "status" TEXT NOT NULL DEFAULT 'MANUAL',
  "authorizationEvidence" TEXT,
  "authorizationScope" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "maxRequestsPerHour" INTEGER,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RadarSource_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RadarSource_platform_key" ON "RadarSource"("platform");
CREATE INDEX "RadarSource_status_enabled_idx" ON "RadarSource"("status", "enabled");

CREATE TABLE "ScoringProfile" (
  "id" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "weights" JSONB NOT NULL,
  "rules" JSONB,
  "prompt" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "approvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ScoringProfile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ScoringProfile_version_key" ON "ScoringProfile"("version");
CREATE INDEX "ScoringProfile_active_approvedAt_idx" ON "ScoringProfile"("active", "approvedAt");
