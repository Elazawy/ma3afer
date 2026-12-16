import { z } from 'zod';
import { isVideoUrl } from './validation-helpers.js';

export const teacherIdSchema = z.uuid();
export const MAX_TEACHER_BIO_LENGTH = 2000;
export { MAX_VIDEO_URL_LENGTH } from './validation-helpers.js';

export const teacherProfileSchema = z.strictObject({
  bio: z.string().trim().min(1).max(MAX_TEACHER_BIO_LENGTH).nullable(),
  introVideoUrl: z
    .string()
    .trim()
    .refine((value) => /^https:\/\//i.test(value) && isVideoUrl(value), {
      message: 'أدخل رابط HTTPS صالحًا للفيديو التعريفي.',
    })
    .nullable(),
});
export type TeacherProfile = z.infer<typeof teacherProfileSchema>;

const listingSchema = z.object({ id: z.uuid(), title: z.string() });

export const publicTeacherProfileSchema = teacherProfileSchema.extend({
  id: teacherIdSchema,
  displayName: z.string().nullable(),
  courses: z.array(
    listingSchema.extend({
      freePreviews: z.array(listingSchema),
    }),
  ),
});
export type PublicTeacherProfile = z.infer<typeof publicTeacherProfileSchema>;
