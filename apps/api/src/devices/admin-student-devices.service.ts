import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  egyptianPhoneSchema,
  type StudentDeviceAccount,
  type ResetStudentDevices,
  type StudentDeviceSearchResult,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import { type Prisma, UserRole } from '../generated/prisma/client';
import { studentPhone } from '../phone-verification/require-verified-phone';
import { PrismaService } from '../prisma/prisma.service';
import { revokeDevicesInTx } from './devices.service';

const SEARCH_LIMIT = 20;

const accountFields = {
  id: true,
  displayName: true,
  email: true,
  studentProfile: {
    select: {
      fullNameAr: true,
      phone: true,
      phoneVerified: true,
      verifiedPhone: true,
      phoneChallenge: {
        select: {
          claimId: true,
          phone: true,
          holder: {
            select: {
              userId: true,
              fullNameAr: true,
              verifiedPhone: true,
              user: { select: { email: true } },
            },
          },
        },
      },
    },
  },
  devices: {
    where: { status: 'ACTIVE' },
    orderBy: [{ lastActiveAt: 'desc' }, { id: 'asc' }],
    select: {
      id: true,
      registrationVersion: true,
      label: true,
      lastActiveAt: true,
    },
  },
} satisfies Prisma.UserSelect;

function toAccount(
  user: Prisma.UserGetPayload<{ select: typeof accountFields }>,
): StudentDeviceAccount {
  const profile = user.studentProfile;
  const challenge = profile?.phoneChallenge;
  const holder = challenge?.holder;
  return {
    id: user.id,
    name: user.studentProfile?.fullNameAr ?? user.displayName,
    email: user.email,
    phone: profile?.phone ?? null,
    phoneVerified: profile ? studentPhone(profile).phoneVerified : false,
    phoneConflict:
      holder &&
      challenge.phone === profile?.phone &&
      holder.verifiedPhone === challenge.phone
        ? {
            claimId: challenge.claimId,
            holderId: holder.userId,
            holderName: holder.fullNameAr,
            holderEmail: holder.user.email,
          }
        : null,
    devices: user.devices.map((device) => ({
      ...device,
      lastActiveAt: device.lastActiveAt.toISOString(),
    })),
  };
}

@Injectable()
export class AdminStudentDevicesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  async search(query: string): Promise<StudentDeviceSearchResult> {
    const phone = egyptianPhoneSchema.safeParse(query);
    // Prisma uses ILIKE for contains. Treat search input as literal text.
    const text = {
      contains: query.replace(/[\\%_]/g, '\\$&'),
      mode: 'insensitive' as const,
    };
    // A complete email or phone must not be crowded out by substring matches.
    if (query.includes('@')) {
      const exact = await this.prisma.user.findFirst({
        where: {
          role: UserRole.STUDENT,
          email: { equals: text.contains, mode: 'insensitive' },
        },
        select: accountFields,
      });
      if (exact) return { students: [toAccount(exact)], hasMore: false };
    }
    const match: Prisma.UserWhereInput = phone.success
      ? { studentProfile: { phone: phone.data } }
      : {
          OR: [
            { displayName: text },
            { studentProfile: { fullNameAr: text } },
            { email: text },
          ],
        };
    const users = await this.prisma.user.findMany({
      where: { role: UserRole.STUDENT, ...match },
      orderBy: [{ displayName: 'asc' }, { email: 'asc' }, { id: 'asc' }],
      select: accountFields,
      take: SEARCH_LIMIT + 1,
    });
    return {
      students: users.slice(0, SEARCH_LIMIT).map(toAccount),
      hasMore: users.length > SEARCH_LIMIT,
    };
  }

  reset(
    adminId: string,
    { studentId, devices }: ResetStudentDevices,
  ): Promise<StudentDeviceAccount> {
    return this.prisma.$transaction(async (tx) => {
      const [student] = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM users WHERE id = ${studentId}::uuid AND role = 'STUDENT' FOR UPDATE`;
      if (!student) throw new NotFoundException('حساب الطالب غير موجود.');

      const resetAt = this.clock.now();
      await revokeDevicesInTx(tx, studentId, devices, resetAt);
      await tx.adminDeviceReset.createMany({
        data: devices.map(({ id: deviceId }) => ({
          adminId,
          deviceId,
          resetAt,
        })),
      });
      return toAccount(
        await tx.user.findUniqueOrThrow({
          where: { id: studentId },
          select: accountFields,
        }),
      );
    });
  }
}
