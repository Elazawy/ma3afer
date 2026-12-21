import { z } from 'zod';

export const MAX_LECTURE_MESSAGE_LENGTH = 2000;

export const lectureMessageSchema = z.strictObject({
  text: z
    .string()
    .trim()
    .min(1, 'اكتب سؤالك أو إجابتك.')
    .max(MAX_LECTURE_MESSAGE_LENGTH, 'النص أطول من الحد المسموح.')
    .refine((text) => !text.includes('\0'), 'النص يحتوي على رمز غير صالح.'),
});
