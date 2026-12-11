-- A supplier order holds several devices, not one.
--
-- Shipping, tax and duty are charges on the order as a whole, so they belong
-- on the order and are shared out across its lines afterwards. A total the
-- vendor actually charged can be given too, for the handling fee or card
-- charge that turns up only on the statement: better recorded as what it is
-- than fudged into a unit price until the sum happens to match.
--
-- Every purchase recorded so far becomes an order of one line, keeping its
-- device, quantity and unit price exactly as they were.

CREATE TABLE "TrackerBuyLine" (
    "id" TEXT NOT NULL,
    "buyId" TEXT NOT NULL,
    "trackerId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCostUsd" INTEGER NOT NULL,
    CONSTRAINT "TrackerBuyLine_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TrackerBuyLine_buyId_idx" ON "TrackerBuyLine"("buyId");
CREATE INDEX "TrackerBuyLine_trackerId_idx" ON "TrackerBuyLine"("trackerId");

ALTER TABLE "TrackerBuyLine"
  ADD CONSTRAINT "TrackerBuyLine_buyId_fkey"
  FOREIGN KEY ("buyId") REFERENCES "TrackerBuy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrackerBuyLine"
  ADD CONSTRAINT "TrackerBuyLine_trackerId_fkey"
  FOREIGN KEY ("trackerId") REFERENCES "Tracker"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Carry each existing purchase across as a single line before the columns it
-- lived in are removed. gen_random_uuid() is built in from Postgres 13.
INSERT INTO "TrackerBuyLine" ("id", "buyId", "trackerId", "quantity", "unitCostUsd")
SELECT gen_random_uuid()::text, "id", "trackerId", "quantity", "unitCostUsd"
FROM "TrackerBuy";

ALTER TABLE "TrackerBuy" ADD COLUMN "taxUsd" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "TrackerBuy" ADD COLUMN "invoiceTotalUsd" INTEGER;

ALTER TABLE "TrackerBuy" DROP CONSTRAINT "TrackerBuy_trackerId_fkey";
DROP INDEX "TrackerBuy_trackerId_idx";
ALTER TABLE "TrackerBuy" DROP COLUMN "trackerId";
ALTER TABLE "TrackerBuy" DROP COLUMN "quantity";
ALTER TABLE "TrackerBuy" DROP COLUMN "unitCostUsd";
