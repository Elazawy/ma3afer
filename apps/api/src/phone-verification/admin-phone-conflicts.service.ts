import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { phoneReviewSchema, type ResolvePhoneConflict } from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { PrismaService } from '../prisma/prisma.service';
import { lockPhone } from './phone-verification.service';

@Injectable()
export class AdminPhoneConflictsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  resolve(adminId: string, decision: ResolvePhoneConflict) {
    const { claimId, claimantId, holderId, phone, replacementPhone } = decision;
    return this.prisma.$transaction(async (tx) => {
      // Follow playback's user-before-profile lock order. Both accounts must
      // still be Students and match the exact claim shown during review.
      await tx.$executeRaw`SELECT id FROM users
        WHERE id IN (${claimantId}::uuid, ${holderId}::uuid)
        ORDER BY id FOR NO KEY UPDATE`;
      await tx.$executeRaw`SELECT id FROM student_profiles
        WHERE user_id IN (${claimantId}::uuid, ${holderId}::uuid)
        ORDER BY user_id FOR NO KEY UPDATE`;
      await lockPhone(tx, phone);
      const pending = await tx.phoneChallenge.findFirst({
        where: {
          claimId,
          userId: claimantId,
          holderId,
          phone,
          student: { phone, verifiedPhone: null, user: { role: 'STUDENT' } },
          holder: { verifiedPhone: phone, user: { role: 'STUDENT' } },
        },
        select: { userId: true },
      });
      if (!pending)
        throw new ConflictException('تغيّرت بيانات المطالبة. حدّث البحث.');
      const releasing = decision.action !== 'CORRECT_CLAIMANT';
      const userId = releasing ? holderId : claimantId;
      await tx.studentProfile.update({
        where: { userId },
        data: {
          phone: replacementPhone,
          phoneVerified: false,
          verifiedPhone: null,
        },
      });
      // A pre-release OTP on any account could otherwise win the next claim.
      await tx.phoneChallenge.deleteMany({
        where: releasing ? { OR: [{ phone }, { userId }] } : { userId },
      });
      await tx.playbackSession.deleteMany({ where: { studentId: userId } });
      const review = await tx.phoneReview.create({
        data: { ...decision, adminId, reviewedAt: this.clock.now() },
      });
      return phoneReviewSchema.parse({
        ...review,
        reviewedAt: review.reviewedAt.toISOString(),
      });
    });
  }
}
