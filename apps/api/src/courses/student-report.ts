import { NotFoundException } from '@nestjs/common';
import { lectureCompleted } from '@ma3afer/shared';
import type { Prisma } from '../generated/prisma/client';
import {
  accessExpiry,
  courseEntitlements,
  lectureGrants,
} from '../ledger/entitlements';
import { nextPaidLecture } from './quiz-gate';
import { watchProgress } from './video-progress';

export type ReportScope = {
  teacherId: string;
  courseId: string;
  profileId: string;
  packageId?: string;
};

const teachingOrder = [
  { section: { sortOrder: 'asc' } },
  { sortOrder: 'asc' },
] satisfies Prisma.LectureOrderByWithRelationInput[];

async function courseLectureScope(
  tx: Prisma.TransactionClient,
  courseId: string,
  studentId: string,
  now: Date,
) {
  const sequence = await tx.lecture.findMany({
    where: { section: { courseId }, isPublished: true },
    orderBy: teachingOrder,
    select: {
      id: true,
      isFree: true,
      quizGate: { select: { lectureItemId: true } },
      ...lectureGrants(studentId, now, courseId),
    },
  });
  const lectureIds: string[] = [];
  const previewIds: string[] = [];
  const gateItems: string[] = [];
  sequence.forEach((lecture, index) => {
    if (accessExpiry(lecture)) {
      lectureIds.push(lecture.id);
    } else if (lecture.isFree && lecture.quizGate) {
      // A target Entitlement grants just the prerequisite Quiz on a Free Preview.
      const target = sequence[nextPaidLecture(sequence, index)];
      if (target && accessExpiry(target)) {
        previewIds.push(lecture.id);
        gateItems.push(lecture.quizGate.lectureItemId);
      }
    }
  });
  return {
    lectures: { id: { in: [...lectureIds, ...previewIds] } },
    items: {
      OR: [{ lectureId: { in: lectureIds } }, { id: { in: gateItems } }],
    },
  };
}

export async function readStudentReport(
  tx: Prisma.TransactionClient,
  now: Date,
  { teacherId, courseId, profileId, packageId }: ReportScope,
) {
  const course = await tx.course.findFirst({
    where: { id: courseId, teacherId, status: 'PUBLISHED' },
    select: {
      title: true,
      packages: packageId
        ? { where: { id: packageId }, select: { name: true } }
        : false,
    },
  });
  if (!course || (packageId && !course.packages.length))
    throw new NotFoundException('التقرير غير متاح.');
  const student = await tx.studentProfile.findFirst({
    where: {
      id: profileId,
      entitlements: {
        some: { ...courseEntitlements(courseId, now), packageId },
      },
    },
    select: { userId: true, fullNameAr: true },
  });
  if (!student) throw new NotFoundException('التقرير غير متاح.');
  const studentId = student.userId;
  const scope = packageId
    ? { lectures: { packages: { some: { packageId } } }, items: {} }
    : await courseLectureScope(tx, courseId, studentId, now);
  const lectures = await tx.lecture.findMany({
    where: {
      section: { courseId },
      isPublished: true,
      ...scope.lectures,
    },
    orderBy: teachingOrder,
    select: {
      id: true,
      title: true,
      section: { select: { title: true } },
      items: {
        where: { type: { in: ['VIDEO', 'QUIZ'] }, ...scope.items },
        orderBy: { sortOrder: 'asc' },
        select: {
          id: true,
          title: true,
          type: true,
          quiz: {
            select: {
              attempts: {
                where: { studentId, passed: { not: null } },
                orderBy: { number: 'desc' },
                select: {
                  number: true,
                  correctCount: true,
                  questionCount: true,
                  passed: true,
                },
              },
            },
          },
          video: {
            select: {
              durationSeconds: true,
              progress: { where: { studentId }, select: { segments: true } },
            },
          },
        },
      },
    },
  });
  return {
    studentName: student.fullNameAr,
    courseTitle: course.title,
    packageName: packageId ? course.packages[0].name : null,
    lectures: lectures.map(({ id, title, section, items }) => {
      const videos = items
        .filter((item) => item.type === 'VIDEO')
        .map(({ id, title, video }) => ({
          id,
          title,
          ...watchProgress(video),
        }));
      const quizzes = items
        .filter((item) => item.type === 'QUIZ')
        .map(({ id, title, quiz }) => ({
          id,
          title,
          attempts: (quiz?.attempts ?? []).map(
            ({ number, correctCount, questionCount, passed }) => {
              if (correctCount === null || passed === null)
                throw new Error('Incomplete Quiz Attempt');
              return { number, correctCount, questionCount, passed };
            },
          ),
        }));
      return {
        id,
        title,
        sectionTitle: section.title,
        completed: lectureCompleted(
          videos.map((video) => ({ ...video, type: 'VIDEO' })),
        ),
        videos,
        quizzes,
      };
    }),
  };
}
