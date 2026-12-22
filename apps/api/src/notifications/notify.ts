import {
  lectureAnswerAnchor,
  payoutAnchor,
  type PayoutDecision,
  type Piasters,
} from '@ma3afer/shared';
import type {
  Course,
  LectureQuestion,
  Notification,
  Prisma,
  TeacherApplication,
} from '../generated/prisma/client';
import { notificationMessagesAr } from '../i18n/notifications.ar';
import { courseEntitlements } from '../ledger/entitlements';

type Notice = Pick<
  Notification,
  'userId' | 'eventKey' | 'messageAr' | 'href' | 'linkLabelAr'
>;

// The inbox doubles as a transactional outbox. Both channels become
// visible only when the caller's domain transaction commits.
export function notify(tx: Prisma.TransactionClient, data: Notice | Notice[]) {
  return tx.notification.createMany({ data, skipDuplicates: true });
}

export function notifyLectureAnswer(
  tx: Prisma.TransactionClient,
  courseId: string,
  {
    id,
    studentId,
    lectureId,
  }: Pick<LectureQuestion, 'id' | 'studentId' | 'lectureId'>,
) {
  return notify(tx, {
    userId: studentId,
    eventKey: 'lecture-answer/' + id,
    ...notificationMessagesAr.lectureAnswer,
    href: `/student/courses/${courseId}/lectures/${lectureId}#${lectureAnswerAnchor(id)}`,
  });
}

export async function recordFirstPublicationAndNotifyStudents(
  tx: Prisma.TransactionClient,
  course: Pick<Course, 'id' | 'title' | 'status'>,
  now: Date,
  lectureId?: string,
) {
  if (course.status !== 'PUBLISHED') return;
  // Record first visibility even with no recipients. Students who enroll
  // later should not get old announcements when moderation restores access.
  const lectures = await tx.lecture.updateManyAndReturn({
    where: {
      id: lectureId,
      section: { courseId: course.id },
      isPublished: true,
      hasBeenPublic: false,
    },
    data: { hasBeenPublic: true, updatedAt: now },
    select: { id: true, title: true },
  });
  if (!lectures.length) return;
  const students = await tx.entitlement.groupBy({
    by: ['studentId'],
    where: courseEntitlements(course.id, now),
  });
  if (!students.length) return;
  for (const lecture of lectures) {
    const message = notificationMessagesAr.lecturePublished(
      course.title,
      lecture.title,
    );
    await notify(
      tx,
      students.map(({ studentId }) => ({
        userId: studentId,
        eventKey: 'lecture-published/' + lecture.id,
        ...message,
        href: '/courses/' + course.id,
      })),
    );
  }
}

export function notifyTeacherApplicationDecision(
  tx: Prisma.TransactionClient,
  application: Pick<
    TeacherApplication,
    'id' | 'userId' | 'submissionNumber' | 'status'
  >,
) {
  const { status } = application;
  if (status !== 'APPROVED' && status !== 'REJECTED') {
    throw new Error('Teacher Application review has no decision');
  }
  return notify(tx, {
    userId: application.userId,
    eventKey: `teacher-application/${application.id}/${application.submissionNumber}`,
    ...(status === 'APPROVED'
      ? {
          ...notificationMessagesAr.teacherApplicationApproved,
          href: '/teacher',
        }
      : {
          ...notificationMessagesAr.teacherApplicationRejected,
          href: '/teacher/apply',
        }),
  });
}

export function notifyPayout(
  tx: Prisma.TransactionClient,
  teacherId: string,
  id: string,
  status: PayoutDecision | 'PAID',
) {
  const copy = notificationMessagesAr.payout;
  return notify(tx, {
    userId: teacherId,
    eventKey: (status === 'PAID' ? 'payout-paid/' : 'payout-decision/') + id,
    messageAr: copy[status],
    linkLabelAr: copy.linkLabelAr,
    href: '/teacher#' + payoutAnchor(id),
  });
}

export function notifyWalletTopUp(
  tx: Prisma.TransactionClient,
  userId: string,
  transactionId: string,
  amountPiasters: Piasters,
) {
  return notify(tx, {
    userId,
    eventKey: 'wallet-top-up/' + transactionId,
    ...notificationMessagesAr.walletTopUp(amountPiasters),
    href: '/student#wallet-activity',
  });
}
