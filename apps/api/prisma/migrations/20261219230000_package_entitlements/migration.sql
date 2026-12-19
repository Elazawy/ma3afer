ALTER TABLE "entitlements"
    ALTER COLUMN "lecture_id" DROP NOT NULL,
    ADD COLUMN "package_id" UUID REFERENCES "packages"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "entitlements_one_target" CHECK (num_nonnulls(lecture_id, package_id) = 1);

CREATE UNIQUE INDEX "entitlements_student_id_package_id_key" ON "entitlements" ("student_id", "package_id");
CREATE INDEX "entitlements_package_id_idx" ON "entitlements" ("package_id");
