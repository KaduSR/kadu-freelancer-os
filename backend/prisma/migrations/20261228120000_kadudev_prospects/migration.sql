CREATE TABLE "Company" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "domain" TEXT,
  "website" TEXT,
  "country" TEXT DEFAULT 'BR',
  "city" TEXT,
  "segment" TEXT,
  "source" TEXT,
  "notes" TEXT,
  "dedupeKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Contact" (
  "id" TEXT NOT NULL,
  "companyId" TEXT,
  "name" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "jobTitle" TEXT,
  "doNotContact" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Prospect" (
  "id" TEXT NOT NULL,
  "companyId" TEXT,
  "contactId" TEXT,
  "source" TEXT NOT NULL,
  "sourceExternalId" TEXT,
  "dedupeKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'NEW',
  "score" INTEGER NOT NULL DEFAULT 0,
  "temperature" TEXT NOT NULL DEFAULT 'COLD',
  "country" TEXT DEFAULT 'BR',
  "city" TEXT,
  "segment" TEXT,
  "problemDetected" TEXT,
  "recommendedService" TEXT,
  "qualificationReason" TEXT,
  "nextActionAt" TIMESTAMP(3),
  "doNotContact" BOOLEAN NOT NULL DEFAULT false,
  "rawData" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Prospect_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProspectActivity" (
  "id" TEXT NOT NULL,
  "prospectId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "payload" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProspectActivity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Company_dedupeKey_key" ON "Company"("dedupeKey");
CREATE UNIQUE INDEX "Prospect_dedupeKey_key" ON "Prospect"("dedupeKey");
CREATE INDEX "Company_name_idx" ON "Company"("name");
CREATE INDEX "Company_country_city_segment_idx" ON "Company"("country", "city", "segment");
CREATE INDEX "Contact_companyId_idx" ON "Contact"("companyId");
CREATE INDEX "Contact_email_idx" ON "Contact"("email");
CREATE INDEX "Contact_phone_idx" ON "Contact"("phone");
CREATE INDEX "Contact_doNotContact_idx" ON "Contact"("doNotContact");
CREATE INDEX "Prospect_status_idx" ON "Prospect"("status");
CREATE INDEX "Prospect_source_idx" ON "Prospect"("source");
CREATE INDEX "Prospect_score_idx" ON "Prospect"("score");
CREATE INDEX "Prospect_temperature_idx" ON "Prospect"("temperature");
CREATE INDEX "Prospect_nextActionAt_idx" ON "Prospect"("nextActionAt");
CREATE INDEX "Prospect_createdAt_idx" ON "Prospect"("createdAt");
CREATE INDEX "ProspectActivity_prospectId_createdAt_idx" ON "ProspectActivity"("prospectId", "createdAt");

ALTER TABLE "Contact" ADD CONSTRAINT "Contact_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Prospect" ADD CONSTRAINT "Prospect_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Prospect" ADD CONSTRAINT "Prospect_contactId_fkey"
  FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProspectActivity" ADD CONSTRAINT "ProspectActivity_prospectId_fkey"
  FOREIGN KEY ("prospectId") REFERENCES "Prospect"("id") ON DELETE CASCADE ON UPDATE CASCADE;
