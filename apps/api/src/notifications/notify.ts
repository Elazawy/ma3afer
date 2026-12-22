import type { Piasters } from '@ma3afer/shared';
import type {
  Notification,
  Prisma,
  TeacherApplication,
} from '../generated/prisma/client';
import { notificationMessagesAr } from '../i18n/notifications.ar';

type Notice = Pick<
  Notification,
  'userId' | 'eventKey' | 'messageAr' | 'href' | 'linkLabelAr'
>;

// The inbox doubles as a transactional outbox. Both channels become
// visible only when the caller's domain transaction commits.
export function notify(tx: Prisma.TransactionClient, data: Notice) {
  return tx.notification.createMany({ data, skipDuplicates: true });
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
