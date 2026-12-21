CREATE TABLE "notifications" (
    "id" UUID NOT NULL PRIMARY KEY,
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "event_key" TEXT NOT NULL,
    "message_ar" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "link_label_ar" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "email_due_at" TIMESTAMPTZ(3) DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "notifications_user_id_event_key_key" ON "notifications"("user_id", "event_key");
CREATE INDEX "notifications_user_id_created_at_id_idx" ON "notifications"("user_id", "created_at", "id");
CREATE INDEX "notifications_email_due_at_idx" ON "notifications"("email_due_at");
