-- Orders are emailed to more than one person — your wife, someone helping
-- with a run — so the address becomes a list rather than one remembered
-- value that each save quietly replaced.

CREATE TABLE "MailRecipient" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "address" TEXT NOT NULL,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MailRecipient_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MailRecipient_address_key" ON "MailRecipient"("address");
CREATE INDEX "MailRecipient_lastUsedAt_idx" ON "MailRecipient"("lastUsedAt");

-- Carry across the one address that was remembered, so nothing saved so far
-- is lost. gen_random_uuid() is built in from Postgres 13.
INSERT INTO "MailRecipient" ("id", "address", "lastUsedAt", "createdAt")
SELECT gen_random_uuid()::text, "value", "updatedAt", "updatedAt"
FROM "Setting"
WHERE "key" = 'orderEmailTo' AND "value" <> '';

-- Setting existed only to hold that one address.
DROP TABLE "Setting";
