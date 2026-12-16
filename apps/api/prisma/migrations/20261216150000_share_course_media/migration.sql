-- Each cloned Lecture owns its metadata but may point at the same Bunny media.
CREATE INDEX "videos_bunny_video_id_idx" ON "videos"("bunny_video_id");
CREATE INDEX "quiz_images_storage_key_idx" ON "quiz_images"("storage_key");
DROP INDEX "videos_bunny_video_id_key";
DROP INDEX "quiz_images_storage_key_key";
