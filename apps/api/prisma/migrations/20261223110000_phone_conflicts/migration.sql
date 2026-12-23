ALTER TABLE "phone_challenges"
    ADD COLUMN "claim_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    ADD COLUMN "holder_id" UUID REFERENCES "student_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "phone_challenges" ALTER COLUMN "claim_id" DROP DEFAULT;

CREATE INDEX "phone_challenges_phone_idx" ON "phone_challenges"("phone");
