CREATE TABLE "phone_challenges" (
    "user_id" UUID PRIMARY KEY REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE,
    "phone" TEXT NOT NULL,
    "digest" TEXT,
    "requested_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0
);
