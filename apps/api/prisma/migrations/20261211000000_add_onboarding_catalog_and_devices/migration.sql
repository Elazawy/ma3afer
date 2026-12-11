-- CreateEnum
CREATE TYPE "TrackSystem" AS ENUM ('GENERAL_SECONDARY', 'BACCALAUREATE');

-- CreateEnum
CREATE TYPE "DeviceStatus" AS ENUM ('ACTIVE', 'REVOKED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "last_device_self_removed_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "refresh_sessions" ADD COLUMN "device_id" UUID;

-- CreateTable
CREATE TABLE "grades" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name_ar" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tracks" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name_ar" TEXT NOT NULL,
    "system" "TrackSystem" NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grade_tracks" (
    "grade_id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "grade_tracks_pkey" PRIMARY KEY ("grade_id","track_id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "full_name_ar" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "phone_verified" BOOLEAN NOT NULL DEFAULT false,
    "verified_phone" TEXT,
    "parent_phone" TEXT NOT NULL,
    "grade_id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "governorate" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "devices" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "device_identifier" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "user_agent" TEXT,
    "status" "DeviceStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_active_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "grades_slug_key" ON "grades"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "tracks_slug_key" ON "tracks"("slug");

-- CreateIndex
CREATE INDEX "grade_tracks_grade_id_sort_order_idx" ON "grade_tracks"("grade_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_user_id_key" ON "student_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_verified_phone_key" ON "student_profiles"("verified_phone") WHERE "verified_phone" IS NOT NULL;

-- CreateIndex
CREATE INDEX "student_profiles_grade_id_track_id_idx" ON "student_profiles"("grade_id", "track_id");

-- CreateIndex
CREATE INDEX "devices_user_id_status_idx" ON "devices"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "devices_user_id_device_identifier_key" ON "devices"("user_id", "device_identifier");

-- CreateIndex
CREATE INDEX "refresh_sessions_device_id_idx" ON "refresh_sessions"("device_id");

-- AddForeignKey
ALTER TABLE "refresh_sessions" ADD CONSTRAINT "refresh_sessions_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "devices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_tracks" ADD CONSTRAINT "grade_tracks_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "grades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_tracks" ADD CONSTRAINT "grade_tracks_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "grades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_grade_id_track_id_fkey" FOREIGN KEY ("grade_id", "track_id") REFERENCES "grade_tracks"("grade_id", "track_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "devices" ADD CONSTRAINT "devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed Egyptian General Secondary & Baccalaureate Grades and Tracks
INSERT INTO "grades" ("id", "slug", "name_ar", "sort_order", "created_at", "updated_at") VALUES
    ('10000000-0000-4000-8000-000000000001', 'secondary-1', 'الصف الأول الثانوي', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000002', 'secondary-2', 'الصف الثاني الثانوي', 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('10000000-0000-4000-8000-000000000003', 'secondary-3', 'الصف الثالث الثانوي', 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "tracks" ("id", "slug", "name_ar", "system", "sort_order", "created_at", "updated_at") VALUES
    ('20000000-0000-4000-8000-000000000001', 'general', 'عام', 'GENERAL_SECONDARY', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-4000-8000-000000000002', 'scientific', 'علمي', 'GENERAL_SECONDARY', 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-4000-8000-000000000003', 'scientific-sciences', 'علمي علوم', 'GENERAL_SECONDARY', 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-4000-8000-000000000004', 'scientific-math', 'علمي رياضة', 'GENERAL_SECONDARY', 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-4000-8000-000000000005', 'literary', 'أدبي', 'GENERAL_SECONDARY', 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-4000-8000-000000000006', 'baccalaureate-foundation', 'البكالوريا المصرية (السنة التمهيدية)', 'BACCALAUREATE', 6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-4000-8000-000000000007', 'baccalaureate-medicine-life-sciences', 'مسار الطب وعلوم الحياة', 'BACCALAUREATE', 7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-4000-8000-000000000008', 'baccalaureate-engineering-cs', 'مسار الهندسة وعلوم الحاسب', 'BACCALAUREATE', 8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-4000-8000-000000000009', 'baccalaureate-business', 'مسار الأعمال', 'BACCALAUREATE', 9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('20000000-0000-4000-8000-000000000010', 'baccalaureate-arts-humanities', 'مسار الآداب والفنون', 'BACCALAUREATE', 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "grade_tracks" ("grade_id", "track_id", "sort_order") VALUES
    -- 1st Secondary
    ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 1),
    ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000006', 2),
    -- 2nd Secondary
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 1),
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000005', 2),
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000007', 3),
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000008', 4),
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000009', 5),
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000010', 6),
    -- 3rd Secondary
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000003', 1),
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000004', 2),
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000005', 3),
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000007', 4),
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000008', 5),
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000009', 6),
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000010', 7)
ON CONFLICT ("grade_id", "track_id") DO NOTHING;
