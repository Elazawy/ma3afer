CREATE TABLE "teacher_profiles" (
    "user_id" UUID NOT NULL,
    "bio" TEXT,
    "intro_video_url" TEXT,

    CONSTRAINT "teacher_profiles_pkey" PRIMARY KEY ("user_id"),
    CONSTRAINT "teacher_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
