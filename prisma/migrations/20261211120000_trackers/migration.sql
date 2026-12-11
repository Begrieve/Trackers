-- A second line of the same business: GPS trackers bought from a supplier in
-- US dollars and sold here in TT dollars.
--
-- Kept apart from the kimchi side, which is weighed and cooked and has
-- batches, while sharing the one list of people: a customer is a customer.
--
-- Money is in cents throughout, US and TT kept in separately named columns so
-- the two can never be added together by accident. The exchange rate is an
-- integer too — times 10,000, so 6.80 is 68000 — because a rate multiplies
-- through every figure after it and a float would drift.

CREATE TABLE "Tracker" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "markupPct" INTEGER NOT NULL DEFAULT 30,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Tracker_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Tracker_name_key" ON "Tracker"("name");
CREATE INDEX "Tracker_name_idx" ON "Tracker"("name");

CREATE TABLE "TrackerBuy" (
    "id" TEXT NOT NULL,
    "trackerId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCostUsd" INTEGER NOT NULL,
    "shippingUsd" INTEGER NOT NULL DEFAULT 0,
    "dutyTtd" INTEGER NOT NULL DEFAULT 0,
    "rate" INTEGER NOT NULL,
    "boughtOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reference" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TrackerBuy_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TrackerBuy_trackerId_idx" ON "TrackerBuy"("trackerId");
CREATE INDEX "TrackerBuy_boughtOn_idx" ON "TrackerBuy"("boughtOn");

CREATE TABLE "TrackerOrder" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "orderedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TrackerOrder_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TrackerOrder_customerId_idx" ON "TrackerOrder"("customerId");
CREATE INDEX "TrackerOrder_status_idx" ON "TrackerOrder"("status");

CREATE TABLE "TrackerOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "trackerId" TEXT NOT NULL,
    "buyId" TEXT,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPriceTtd" INTEGER NOT NULL,
    "unitCostTtd" INTEGER NOT NULL,
    CONSTRAINT "TrackerOrderItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TrackerOrderItem_orderId_idx" ON "TrackerOrderItem"("orderId");
CREATE INDEX "TrackerOrderItem_buyId_idx" ON "TrackerOrderItem"("buyId");
CREATE INDEX "TrackerOrderItem_trackerId_idx" ON "TrackerOrderItem"("trackerId");

CREATE TABLE "TrackerPayment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TrackerPayment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TrackerPayment_orderId_idx" ON "TrackerPayment"("orderId");
CREATE INDEX "TrackerPayment_customerId_idx" ON "TrackerPayment"("customerId");

ALTER TABLE "TrackerBuy" ADD CONSTRAINT "TrackerBuy_trackerId_fkey" FOREIGN KEY ("trackerId") REFERENCES "Tracker"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrackerOrder" ADD CONSTRAINT "TrackerOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrackerOrder" ADD CONSTRAINT "TrackerOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TrackerOrderItem" ADD CONSTRAINT "TrackerOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "TrackerOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrackerOrderItem" ADD CONSTRAINT "TrackerOrderItem_trackerId_fkey" FOREIGN KEY ("trackerId") REFERENCES "Tracker"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TrackerOrderItem" ADD CONSTRAINT "TrackerOrderItem_buyId_fkey" FOREIGN KEY ("buyId") REFERENCES "TrackerBuy"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TrackerPayment" ADD CONSTRAINT "TrackerPayment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "TrackerOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrackerPayment" ADD CONSTRAINT "TrackerPayment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
