-- Something taken off an order's total: a chipped glass, a scratched device,
-- a goodwill discount. The unit prices on the lines stay exactly as sold; the
-- reduction is recorded beside them, with its reason, so the books show both
-- what it should have come to and what was actually charged.
--
-- Defaults to zero, so every order already in the books is unchanged.
ALTER TABLE "Order" ADD COLUMN "reductionTtd" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN "reductionReason" TEXT;

ALTER TABLE "TrackerOrder" ADD COLUMN "reductionTtd" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "TrackerOrder" ADD COLUMN "reductionReason" TEXT;

ALTER TABLE "ArtOrder" ADD COLUMN "reductionTtd" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ArtOrder" ADD COLUMN "reductionReason" TEXT;
