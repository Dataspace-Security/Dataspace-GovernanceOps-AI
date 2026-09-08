-- CreateTable
CREATE TABLE "DataFlowLink" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "sourceId" TEXT NOT NULL,
    "storageId" TEXT NOT NULL,
    CONSTRAINT "DataFlowLink_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DataFlowSource"("id") ON DELETE CASCADE,
    CONSTRAINT "DataFlowLink_storageId_fkey" FOREIGN KEY ("storageId") REFERENCES "DataFlowStorage"("id") ON DELETE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "DataFlowLink_sourceId_storageId_key" ON "DataFlowLink"("sourceId", "storageId");

-- CreateIndex
CREATE INDEX "DataFlowLink_sourceId_idx" ON "DataFlowLink"("sourceId");
