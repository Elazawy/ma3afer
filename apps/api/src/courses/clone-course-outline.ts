import { randomUUID } from 'node:crypto';
import type { Attachment, Prisma, QuizImage } from '../generated/prisma/client';
import { defaultViewLimit, lockContentLimits } from './platform-settings';
import { COURSE_LECTURE_QUIZ_DETAIL_INCLUDE } from './courses.mapper';

// Copy the ordered graph in batches. Only immutable media references cross
// Course boundaries. Retries allocate a new upload attempt and media key.
export async function cloneCourseOutline(
  tx: Prisma.TransactionClient,
  sourceId: string,
  courseId: string,
) {
  // Webhooks update processing Videos independently of the Course lock.
  await tx.$executeRaw`SELECT v.id FROM videos v
    JOIN lecture_items i ON i.id = v.lecture_item_id
    JOIN lectures l ON l.id = i.lecture_id
    JOIN sections s ON s.id = l.section_id
    WHERE s.course_id = ${sourceId}::uuid AND v.status IN ('UPLOADING','PROCESSING')
    ORDER BY v.id FOR UPDATE OF v`;
  await tx.$executeRaw`SELECT a.id FROM attachments a
    JOIN lecture_items i ON i.id = a.lecture_item_id
    JOIN lectures l ON l.id = i.lecture_id
    JOIN sections s ON s.id = l.section_id
    WHERE s.course_id = ${sourceId}::uuid AND a.status = 'UPLOADING'
    ORDER BY a.id FOR UPDATE OF a`;
  const source = await tx.section.findMany({
    where: { courseId: sourceId },
    include: {
      lectures: {
        include: { items: { include: COURSE_LECTURE_QUIZ_DETAIL_INCLUDE } },
      },
    },
  });
  const viewLimit = defaultViewLimit(await lockContentLimits(tx));
  const sections: Prisma.SectionCreateManyInput[] = [];
  const lectures: Prisma.LectureCreateManyInput[] = [];
  const items: Prisma.LectureItemCreateManyInput[] = [];
  const videos: Prisma.VideoCreateManyInput[] = [];
  const attachments: Prisma.AttachmentCreateManyInput[] = [];
  const quizzes: Prisma.QuizCreateManyInput[] = [];
  const questions: Prisma.QuizQuestionCreateManyInput[] = [];
  const options: Prisma.QuizOptionCreateManyInput[] = [];
  const images: Prisma.QuizImageCreateManyInput[] = [];

  for (const section of source) {
    const sectionId = randomUUID();
    sections.push({
      id: sectionId,
      courseId,
      title: section.title,
      sortOrder: section.sortOrder,
    });
    for (const lecture of section.lectures) {
      const lectureId = randomUUID();
      lectures.push({
        id: lectureId,
        sectionId,
        title: lecture.title,
        sortOrder: lecture.sortOrder,
        viewLimit,
        isFree: lecture.isFree,
        pricePiasters: lecture.pricePiasters,
        isPublished: lecture.isPublished,
      });

      const imageIds = new Map<string, string>();
      function copyImage(image: QuizImage | null) {
        if (!image) return null;
        const existing = imageIds.get(image.id);
        if (existing) return existing;
        const id = randomUUID();
        imageIds.set(image.id, id);
        images.push({
          id,
          lectureId,
          ...storageMetadata(image),
          checksumSha256: image.checksumSha256,
          status: image.status,
        });
        return id;
      }

      for (const item of lecture.items) {
        const lectureItemId = randomUUID();
        items.push({
          id: lectureItemId,
          lectureId,
          title: item.title,
          type: item.type,
          sortOrder: item.sortOrder,
        });
        const { video, attachment, quiz } = item;
        if (video) {
          videos.push({
            lectureItemId,
            bunnyLibraryId: video.bunnyLibraryId,
            bunnyVideoId: video.bunnyVideoId,
            status: video.status,
            drmReady: video.drmReady,
            encodeProgress: video.encodeProgress,
            durationSeconds: video.durationSeconds,
            fileName: video.fileName,
            mimeType: video.mimeType,
            fileSizeBytes: video.fileSizeBytes,
            failureReason: video.failureReason,
            uploadedAt: video.uploadedAt,
            readyAt: video.readyAt,
          });
        }
        if (attachment) {
          attachments.push({
            lectureItemId,
            ...storageMetadata(attachment),
            uploadAttemptId: attachment.uploadAttemptId,
            checksumSha256: attachment.checksumSha256,
            status: attachment.status,
          });
        }
        if (!quiz) continue;
        const quizId = randomUUID();
        quizzes.push({
          id: quizId,
          gateLectureId: quiz.gateLectureId ? lectureId : null,
          lectureItemId,
          passingScorePercent: quiz.passingScorePercent,
          timeLimitMinutes: quiz.timeLimitMinutes,
          shuffleQuestions: quiz.shuffleQuestions,
          shuffleOptions: quiz.shuffleOptions,
        });
        for (const question of quiz.questions) {
          const questionId = randomUUID();
          questions.push({
            id: questionId,
            quizId,
            type: question.type,
            prompt: question.prompt,
            sortOrder: question.sortOrder,
            imageId: copyImage(question.image),
          });
          for (const option of question.options) {
            options.push({
              questionId,
              text: option.text,
              isCorrect: option.isCorrect,
              sortOrder: option.sortOrder,
              imageId: copyImage(option.image),
            });
          }
        }
      }
    }
  }
  await tx.section.createMany({ data: sections });
  await tx.lecture.createMany({ data: lectures });
  await tx.lectureItem.createMany({ data: items });
  await tx.video.createMany({ data: videos });
  await tx.attachment.createMany({ data: attachments });
  await tx.quizImage.createMany({ data: images });
  await tx.quiz.createMany({ data: quizzes });
  await tx.quizQuestion.createMany({ data: questions });
  await tx.quizOption.createMany({ data: options });
}

function storageMetadata(file: QuizImage | Attachment) {
  const {
    storageKey,
    fileName,
    mimeType,
    fileSizeBytes,
    failureReason,
    uploadedAt,
  } = file;
  return {
    storageKey,
    fileName,
    mimeType,
    fileSizeBytes,
    failureReason,
    uploadedAt,
  };
}
