CREATE TABLE "admin_device_resets" (
    "id" UUID PRIMARY KEY,
    "admin_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "device_id" UUID NOT NULL REFERENCES "devices"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "reset_at" TIMESTAMPTZ(3) NOT NULL
);

CREATE INDEX "admin_device_resets_device_id_reset_at_idx" ON "admin_device_resets"("device_id", "reset_at");
