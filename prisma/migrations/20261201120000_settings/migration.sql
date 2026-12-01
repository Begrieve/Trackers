-- Small odds and ends the app remembers between visits — at the moment just
-- the address orders are emailed to. A table rather than an environment
-- variable so it can be changed from the app without a redeploy, and so the
-- demo schema keeps its own copy.

CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);
