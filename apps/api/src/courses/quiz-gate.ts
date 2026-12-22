import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { accessExpiry, lectureGrants } from '../ledger/entitlements';
import { publishedLecture } from './published-lecture';

export type StudyPath = {
  courseId: string;
  lectureId: string;
  studentId: string;
};

type Sequence = { id: string; isFree: boolean }[];

// A gate protects the next paid Lecture, even across Sections or previews.
function gateSources(sequence: Sequence, target: number) {
  const ids: string[] = [];
  for (let i = target - 1; i >= 0; i--) {
    ids.push(sequence[i].id);
    if (!sequence[i].isFree) break;
  }
  return ids;
}

async function firstUnmetGate(
  tx: Prisma.TransactionClient,
  { courseId, studentId }: StudyPath,
  now: Date,
  sources: string[],
) {
  if (!sources.length) return;
  const gate = await tx.quiz.findFirst({
    where: {
      gateLectureId: { in: sources },
      attempts: { none: { studentId, passed: true } },
    },
    select: {
      passingScorePercent: true,
      gateLecture: {
        select: { isFree: true, ...lectureGrants(studentId, now, courseId) },
      },
      lectureItem: { select: { id: true, lectureId: true, title: true } },
      attempts: {
        where: { studentId, passed: false },
        take: 1,
        select: { id: true },
      },
    },
    orderBy: [
      { gateLecture: { section: { sortOrder: 'asc' } } },
      { gateLecture: { sortOrder: 'asc' } },
    ],
  });
  if (!gate?.gateLecture) return;
  return {
    needsAccess: !gate.gateLecture.isFree && !accessExpiry(gate.gateLecture),
    lectureId: gate.lectureItem.lectureId,
    itemId: gate.lectureItem.id,
    title: gate.lectureItem.title,
    passingScorePercent: gate.passingScorePercent,
    failed: gate.attempts.length > 0,
  };
}

export function nextPaidLecture(sequence: Sequence, index: number) {
  return sequence.findIndex((row, i) => i > index && !row.isFree);
}

async function gateTarget(
  tx: Prisma.TransactionClient,
  path: StudyPath,
  now: Date,
  sequence: Sequence,
  index: number,
) {
  const next = nextPaidLecture(sequence, index);
  if (next < 0) return;
  const id = sequence[next].id;
  const lecture = await tx.lecture.findFirst({
    where: { ...publishedLecture(path.courseId, id), isFree: false },
    select: lectureGrants(path.studentId, now, path.courseId),
  });
  const expiresAt = lecture && accessExpiry(lecture);
  if (!expiresAt) return;
  const otherSources = gateSources(sequence, next).filter(
    (source) => source !== sequence[index].id,
  );
  return {
    id,
    expiresAt,
    remainingGate: await firstUnmetGate(tx, path, now, otherSources),
  };
}

export async function studyAccess(
  tx: Prisma.TransactionClient,
  path: StudyPath,
  now: Date,
  lecture: { expiry?: Date; isFree: boolean; gateItemId?: string },
) {
  const { expiry, isFree, gateItemId } = lecture;
  const unavailable = 'المحاضرة غير متاحة.';
  if (!expiry && !(isFree && gateItemId))
    throw new NotFoundException(unavailable);
  const sequence = await tx.lecture.findMany({
    where: {
      isPublished: true,
      section: { courseId: path.courseId, course: { status: 'PUBLISHED' } },
    },
    orderBy: [{ section: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
    select: { id: true, isFree: true },
  });
  const index = sequence.findIndex(
    (row) => row.id === path.lectureId.toLowerCase(),
  );
  if (index < 0) throw new NotFoundException(unavailable);
  if (!isFree) {
    const gate = await firstUnmetGate(
      tx,
      path,
      now,
      gateSources(sequence, index),
    );
    if (gate)
      throw new ForbiddenException({
        statusCode: 403,
        code: 'QUIZ_GATE',
        message: 'اجتز الاختبار المطلوب أولًا لفتح هذه المحاضرة.',
        gate,
      });
  }
  const target = gateItemId
    ? await gateTarget(tx, path, now, sequence, index)
    : undefined;
  // A Student entitled to the target can take a prerequisite on a Free
  // Preview. That exception applies only to the selected Quiz.
  const expiresAt = expiry ?? target?.expiresAt;
  if (!expiresAt) throw new NotFoundException(unavailable);
  return {
    expiresAt,
    unlocksLectureId: target?.id,
    remainingGate: target?.remainingGate,
    onlyItemId: expiry ? undefined : gateItemId,
  };
}
