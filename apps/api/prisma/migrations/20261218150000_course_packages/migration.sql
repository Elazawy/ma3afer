-- CreateTable
CREATE TABLE "packages" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "price_piasters" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_lectures" (
    "package_id" UUID NOT NULL,
    "lecture_id" UUID NOT NULL,

    CONSTRAINT "package_lectures_pkey" PRIMARY KEY ("package_id","lecture_id")
);

-- CreateIndex
CREATE INDEX "packages_course_id_created_at_idx" ON "packages"("course_id", "created_at");

-- CreateIndex
CREATE INDEX "package_lectures_lecture_id_idx" ON "package_lectures"("lecture_id");

-- AddForeignKey
ALTER TABLE "packages" ADD CONSTRAINT "packages_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_lectures" ADD CONSTRAINT "package_lectures_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_lectures" ADD CONSTRAINT "package_lectures_lecture_id_fkey" FOREIGN KEY ("lecture_id") REFERENCES "lectures"("id") ON DELETE CASCADE ON UPDATE CASCADE;
