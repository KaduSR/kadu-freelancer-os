ALTER TABLE "Proposal"
  ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "approvedAt" TIMESTAMP(3),
  ADD COLUMN "sentAt" TIMESTAMP(3),
  ADD COLUMN "rejectedAt" TIMESTAMP(3),
  ADD COLUMN "manualSendConfirmed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "estimatedDays" INTEGER,
  ADD COLUMN "reviewNotes" TEXT,
  ADD COLUMN "rejectionReason" TEXT;

CREATE INDEX "Proposal_origin_idx" ON "Proposal"("origin");
CREATE INDEX "Proposal_approvedAt_idx" ON "Proposal"("approvedAt");
CREATE INDEX "Proposal_sentAt_idx" ON "Proposal"("sentAt");
