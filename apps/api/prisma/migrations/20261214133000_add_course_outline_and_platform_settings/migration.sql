-- CreateTable
CREATE TABLE "platform_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "min_price_piasters" INTEGER NOT NULL DEFAULT 1000,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "platform_settings_singleton_check" CHECK ("id" = 'default'),
    CONSTRAINT "platform_settings_min_price_check" CHECK ("min_price_piasters" >= 1)
);

-- Seed default PlatformSetting singleton row
INSERT INTO "platform_settings" ("id", "min_price_piasters", "created_at", "updated_at")
VALUES ('default', 1000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

-- CreateTable
CREATE TABLE "sections" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sections_sort_order_check" CHECK ("sort_order" >= 1)
);

-- CreateTable
CREATE TABLE "lectures" (
    "id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "is_free" BOOLEAN NOT NULL DEFAULT false,
    "price_piasters" INTEGER,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lectures_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "lectures_sort_order_check" CHECK ("sort_order" >= 1),
    CONSTRAINT "lectures_pricing_check" CHECK (
        ("is_free" = true AND "price_piasters" IS NULL)
        OR ("is_free" = false AND "price_piasters" IS NOT NULL AND "price_piasters" > 0)
    )
);

-- CreateIndex
CREATE UNIQUE INDEX "sections_course_id_sort_order_key" ON "sections"("course_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "lectures_section_id_sort_order_key" ON "lectures"("section_id", "sort_order");

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lectures" ADD CONSTRAINT "lectures_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
