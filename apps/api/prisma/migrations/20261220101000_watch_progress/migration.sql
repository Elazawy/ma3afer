-- AlterTable
ALTER TABLE "playback_sessions" ADD COLUMN "credit_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "playback_sessions" ALTER COLUMN "credit_from" DROP DEFAULT;

-- CreateTable
CREATE TABLE "video_progress" (
    "student_id" UUID NOT NULL,
    "video_id" UUID NOT NULL,
    "segments" JSONB NOT NULL,

    CONSTRAINT "video_progress_pkey" PRIMARY KEY ("student_id","video_id")
);

-- CreateTable
CREATE TABLE "lecture_progress" (
    "student_id" UUID NOT NULL,
    "lecture_id" UUID NOT NULL,
    "quiz_passed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "lecture_progress_pkey" PRIMARY KEY ("student_id","lecture_id")
);

-- CreateIndex
CREATE INDEX "video_progress_video_id_idx" ON "video_progress"("video_id");

-- CreateIndex
CREATE INDEX "lecture_progress_lecture_id_idx" ON "lecture_progress"("lecture_id");

-- AddForeignKey
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_video_id_fkey" FOREIGN KEY ("video_id") REFERENCES "videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lecture_progress" ADD CONSTRAINT "lecture_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lecture_progress" ADD CONSTRAINT "lecture_progress_lecture_id_fkey" FOREIGN KEY ("lecture_id") REFERENCES "lectures"("id") ON DELETE CASCADE ON UPDATE CASCADE;

