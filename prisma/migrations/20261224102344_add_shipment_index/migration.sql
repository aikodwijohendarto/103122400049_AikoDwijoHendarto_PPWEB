-- CreateIndex
CREATE INDEX "Shipment_status_createdAt_id_idx" ON "Shipment"("status", "createdAt" DESC, "id" DESC);
