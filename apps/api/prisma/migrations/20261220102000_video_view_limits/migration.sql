ALTER TABLE "platform_settings"
    ADD COLUMN "min_view_limit" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN "max_view_limit" INTEGER NOT NULL DEFAULT 10,
    ADD CONSTRAINT "valid_view_limit_bounds" CHECK ("min_view_limit" >= 1 AND "min_view_limit" <= "max_view_limit");

ALTER TABLE "lectures" ADD COLUMN "view_limit" INTEGER NOT NULL DEFAULT 4 CHECK ("view_limit" > 0);
ALTER TABLE "packages" ADD COLUMN "view_limit" INTEGER NOT NULL DEFAULT 4 CHECK ("view_limit" > 0);
ALTER TABLE "playback_sessions" ADD COLUMN "counted" BOOLEAN NOT NULL DEFAULT false;

-- Historical coverage cannot identify individual viewings. Start counts at zero.
ALTER TABLE "video_progress"
    ADD COLUMN "view_count" INTEGER NOT NULL DEFAULT 0 CHECK ("view_count" >= 0),
    ADD COLUMN "pending_segments" JSONB NOT NULL DEFAULT '[]';
