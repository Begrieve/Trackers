-- A device needs a picture and a spec list before it can go on a sheet you
-- print and hand to someone.
--
-- Specifications are free text, `Label: value` a line, rather than columns:
-- one device has a replaceable battery, the next is rechargeable, the one
-- after has a siren, and a fixed set of columns would be wrong within a
-- month. The comparison table is built from whatever labels turn up.

ALTER TABLE "Tracker" ADD COLUMN "imageUrl" TEXT;
ALTER TABLE "Tracker" ADD COLUMN "specs" TEXT;
ALTER TABLE "Tracker" ADD COLUMN "vendorUrl" TEXT;
ALTER TABLE "Tracker" ADD COLUMN "catalogueId" TEXT;

CREATE UNIQUE INDEX "Tracker_catalogueId_key" ON "Tracker"("catalogueId");
