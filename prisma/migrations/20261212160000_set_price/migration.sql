-- A price you have decided on, rather than one worked out from the mark-up.
--
-- Shelf prices are round: TT$330, not TT$264.98. Where this is set it wins
-- everywhere — the sheet, the cards, a new sale — and the mark-up stops
-- being the price and starts being a report of what that price earns.
-- Null keeps the old behaviour, cost plus the mark-up.

ALTER TABLE "Tracker" ADD COLUMN "priceTtd" INTEGER;
