-- The third area of the same business: custom painted work.
--
-- Nothing here is stock. Every piece is painted to order, so the price is
-- settled piece by piece rather than read off a list, and often the client
-- brings the thing to be painted on — a bottle, a bag, a stone they already
-- own — in which case there is no material to pay for at all.
--
-- "Client supplied" is kept as its own fact rather than a materials cost of
-- zero. One says there was nothing to buy; the other could just as easily be
-- a figure nobody got round to filling in.

CREATE TABLE "ArtPiece" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "usualPriceTtd" INTEGER,
    "usualMaterialsTtd" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ArtPiece_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ArtPiece_name_key" ON "ArtPiece"("name");
CREATE INDEX "ArtPiece_name_idx" ON "ArtPiece"("name");

CREATE TABLE "ArtOrder" (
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
    CONSTRAINT "ArtOrder_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ArtOrder_customerId_idx" ON "ArtOrder"("customerId");
CREATE INDEX "ArtOrder_status_idx" ON "ArtOrder"("status");

CREATE TABLE "ArtOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "pieceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "detail" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitPriceTtd" INTEGER NOT NULL,
    "materialsTtd" INTEGER NOT NULL DEFAULT 0,
    "clientSupplied" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "ArtOrderItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ArtOrderItem_orderId_idx" ON "ArtOrderItem"("orderId");
CREATE INDEX "ArtOrderItem_pieceId_idx" ON "ArtOrderItem"("pieceId");

CREATE TABLE "ArtPayment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ArtPayment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ArtPayment_orderId_idx" ON "ArtPayment"("orderId");
CREATE INDEX "ArtPayment_customerId_idx" ON "ArtPayment"("customerId");

ALTER TABLE "ArtOrder" ADD CONSTRAINT "ArtOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ArtOrder" ADD CONSTRAINT "ArtOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ArtOrderItem" ADD CONSTRAINT "ArtOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ArtOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ArtOrderItem" ADD CONSTRAINT "ArtOrderItem_pieceId_fkey" FOREIGN KEY ("pieceId") REFERENCES "ArtPiece"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ArtPayment" ADD CONSTRAINT "ArtPayment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ArtOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ArtPayment" ADD CONSTRAINT "ArtPayment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
