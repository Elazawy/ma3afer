import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  ServiceUnavailableException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { PHONE_CODE_LENGTH } from '@ma3afer/shared';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { studentPhone } from './require-verified-phone';
import { WhatsAppClient } from './whatsapp.client';

const CODE_TTL_MS = 5 * 60_000;

@Injectable()
export class PhoneVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsapp: WhatsAppClient,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  private digest(userId: string, phone: string, code: string) {
    return createHmac('sha256', this.config.jwtSecret)
      .update(`phone-verification:${userId}:${phone}:${code}`)
      .digest();
  }

  private async lockProfile(tx: Prisma.TransactionClient, userId: string) {
    await tx.$executeRaw`SELECT id FROM student_profiles WHERE user_id = ${userId}::uuid FOR UPDATE`;
    const profile = await tx.studentProfile.findUniqueOrThrow({
      where: { userId },
      select: {
        id: true,
        phone: true,
        phoneVerified: true,
        verifiedPhone: true,
        phoneChallenge: true,
      },
    });
    return {
      profileId: profile.id,
      ...studentPhone(profile),
      challenge: profile.phoneChallenge,
    };
  }

  async request(userId: string) {
    const requestedAt = this.clock.now();
    const { profileId, phone, phoneVerified } = await this.prisma.$transaction(
      async (tx) => {
        const profile = await this.lockProfile(tx, userId);
        if (profile.phoneVerified) return profile;
        if (
          profile.challenge &&
          requestedAt.getTime() - profile.challenge.requestedAt.getTime() <
            60_000
        ) {
          throw new HttpException(
            {
              statusCode: 429,
              code: 'PHONE_CODE_COOLDOWN',
              message: 'انتظر دقيقة قبل طلب رمز جديد.',
            },
            429,
          );
        }
        // Reserve the send under lock. Only activate the code after WhatsApp accepts it.
        const data = {
          phone: profile.phone,
          requestedAt,
          digest: null,
          attempts: 0,
        };
        await tx.phoneChallenge.upsert({
          where: { userId },
          create: { userId, ...data },
          update: data,
        });
        return profile;
      },
    );
    if (phoneVerified) return { profileId, phone, phoneVerified };

    const code = randomInt(10 ** PHONE_CODE_LENGTH)
      .toString()
      .padStart(PHONE_CODE_LENGTH, '0');
    try {
      await this.whatsapp.sendCode(phone, code);
    } catch {
      await this.prisma.phoneChallenge.deleteMany({
        where: { userId, requestedAt },
      });
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'PHONE_DELIVERY_FAILED',
        message: 'تعذّر إرسال رمز التحقق عبر واتساب. حاول مرة أخرى.',
      });
    }
    await this.prisma.phoneChallenge.updateMany({
      where: { userId, requestedAt },
      data: { digest: this.digest(userId, phone, code).toString('hex') },
    });
    return { profileId, phone, phoneVerified };
  }

  async confirm(userId: string, code: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const { profileId, phone, challenge } = await this.lockProfile(
        tx,
        userId,
      );
      if (
        !challenge?.digest ||
        challenge.phone !== phone ||
        challenge.attempts >= 5 ||
        this.clock.now().getTime() - challenge.requestedAt.getTime() >=
          CODE_TTL_MS
      ) {
        return null;
      }
      if (
        !timingSafeEqual(
          this.digest(userId, phone, code),
          Buffer.from(challenge.digest, 'hex'),
        )
      ) {
        await tx.phoneChallenge.update({
          where: { userId },
          data: { attempts: { increment: 1 } },
        });
        return null;
      }
      try {
        await tx.studentProfile.update({
          where: { userId },
          data: { phoneVerified: true, verifiedPhone: phone },
        });
      } catch (error) {
        // The partial unique index arbitrates simultaneous claims by different Students.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException({
            statusCode: 409,
            code: 'PHONE_ALREADY_CLAIMED',
            message: 'هذا الرقم موثّق لحساب آخر. تواصل مع الدعم للمساعدة.',
          });
        }
        throw error;
      }
      await tx.phoneChallenge.delete({ where: { userId } });
      return { profileId, phone, phoneVerified: true };
    });
    // Commit failed attempts before returning an error.
    if (!result)
      throw new BadRequestException({
        statusCode: 400,
        code: 'PHONE_CODE_INVALID',
        message: 'رمز التحقق غير صحيح أو انتهت صلاحيته.',
      });
    return result;
  }
}
