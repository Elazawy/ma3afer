import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  DEVICE_ERROR_CODES,
  DEVICE_SELF_REMOVAL_COOLDOWN_MS,
  MAX_STUDENT_REGISTERED_DEVICES,
  type CurrentUser,
  type DeviceLimitBlockedResponse,
  type DeviceListResponse,
  type RegisteredDevice,
  type SelfRemoveDeviceResponse,
} from '@ma3afer/shared';
import { AUTH_CLOCK, type AuthClock } from '../auth/clock';
import {
  DeviceStatus,
  UserRole,
  type Device,
  type Prisma,
  type User,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { formatDeviceLabel, normalizeUserAgent } from './device-label';

export type AuthorizeDeviceResult =
  | { readonly allowed: true; readonly device: Device }
  | { readonly allowed: false; readonly payload: DeviceLimitBlockedResponse };

interface CooldownInfo {
  readonly canSelfRemove: boolean;
  readonly lastSelfRemovedAt: string | null;
  readonly nextSelfRemovalAvailableAt: string | null;
}

function computeSelfRemovalCooldown(
  role: UserRole,
  lastDeviceSelfRemovedAt: Date | null,
  now: Date,
): CooldownInfo {
  if (role !== UserRole.STUDENT || lastDeviceSelfRemovedAt === null) {
    return {
      canSelfRemove: true,
      lastSelfRemovedAt: lastDeviceSelfRemovedAt
        ? lastDeviceSelfRemovedAt.toISOString()
        : null,
      nextSelfRemovalAvailableAt: null,
    };
  }

  const nextAvailableAt = new Date(
    lastDeviceSelfRemovedAt.getTime() + DEVICE_SELF_REMOVAL_COOLDOWN_MS,
  );
  const canSelfRemove = now.getTime() >= nextAvailableAt.getTime();
  return {
    canSelfRemove,
    lastSelfRemovedAt: lastDeviceSelfRemovedAt.toISOString(),
    nextSelfRemovalAvailableAt: canSelfRemove
      ? null
      : nextAvailableAt.toISOString(),
  };
}

function toRegisteredDevice(
  device: Device,
  currentDeviceId: string | null,
): RegisteredDevice {
  return {
    id: device.id,
    label: device.label,
    userAgent: device.userAgent,
    lastActiveAt: device.lastActiveAt.toISOString(),
    createdAt: device.createdAt.toISOString(),
    isCurrent: currentDeviceId === device.id,
  };
}

function buildDeviceLimitPayload(params: {
  role: UserRole;
  activeDevices: readonly Device[];
  lastDeviceSelfRemovedAt: Date | null;
  now: Date;
}): DeviceLimitBlockedResponse {
  const cooldown = computeSelfRemovalCooldown(
    params.role,
    params.lastDeviceSelfRemovedAt,
    params.now,
  );
  const canSignInNow =
    params.role !== UserRole.STUDENT ||
    params.activeDevices.length < MAX_STUDENT_REGISTERED_DEVICES;

  return {
    code: DEVICE_ERROR_CODES.DEVICE_LIMIT_REACHED,
    message:
      'تم الوصول إلى الحد الأقصى للأجهزة المسجلة لحساب الطالب (جهازان كحد أقصى). يمكنك إزالة أحد الأجهزة المسجلة مرة واحدة كل 30 يوماً للمتابعة.',
    maxDevices: MAX_STUDENT_REGISTERED_DEVICES,
    activeDevices: params.activeDevices.map((d) => toRegisteredDevice(d, null)),
    canSelfRemove: cooldown.canSelfRemove,
    lastSelfRemovedAt: cooldown.lastSelfRemovedAt,
    nextSelfRemovalAvailableAt: cooldown.nextSelfRemovalAvailableAt,
    canSignInNow,
  };
}

@Injectable()
export class DevicesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AUTH_CLOCK) private readonly clock: AuthClock,
  ) {}

  /**
   * Authorizes and registers/updates a Registered Device inside a user-locked transaction.
   * Students are capped at 2 active devices; Teachers and Admins are exempt.
   */
  async authorizeAndRegisterDeviceInTx(
    tx: Prisma.TransactionClient,
    params: {
      user: Pick<User, 'id' | 'role' | 'lastDeviceSelfRemovedAt'>;
      deviceIdentifier: string;
      userAgent?: string;
      now: Date;
    },
  ): Promise<AuthorizeDeviceResult> {
    const normalizedUa = normalizeUserAgent(params.userAgent);
    const label = formatDeviceLabel(normalizedUa);

    const existing = await tx.device.findUnique({
      where: {
        userId_deviceIdentifier: {
          userId: params.user.id,
          deviceIdentifier: params.deviceIdentifier,
        },
      },
    });

    if (existing && existing.status === DeviceStatus.ACTIVE) {
      const updated = await tx.device.update({
        where: { id: existing.id },
        data: {
          lastActiveAt: params.now,
          label,
          userAgent: normalizedUa ?? existing.userAgent,
        },
      });
      return { allowed: true, device: updated };
    }

    if (params.user.role === UserRole.STUDENT) {
      const activeDevices = await tx.device.findMany({
        where: { userId: params.user.id, status: DeviceStatus.ACTIVE },
        orderBy: [{ lastActiveAt: 'desc' }, { createdAt: 'desc' }],
      });

      if (activeDevices.length >= MAX_STUDENT_REGISTERED_DEVICES) {
        return {
          allowed: false,
          payload: buildDeviceLimitPayload({
            role: params.user.role,
            activeDevices,
            lastDeviceSelfRemovedAt: params.user.lastDeviceSelfRemovedAt,
            now: params.now,
          }),
        };
      }
    }

    if (existing) {
      const reactivated = await tx.device.update({
        where: { id: existing.id },
        data: {
          status: DeviceStatus.ACTIVE,
          revokedAt: null,
          registrationVersion: { increment: 1 },
          lastActiveAt: params.now,
          label,
          userAgent: normalizedUa ?? existing.userAgent,
        },
      });
      return { allowed: true, device: reactivated };
    }

    const created = await tx.device.create({
      data: {
        userId: params.user.id,
        deviceIdentifier: params.deviceIdentifier,
        label,
        userAgent: normalizedUa,
        status: DeviceStatus.ACTIVE,
        lastActiveAt: params.now,
      },
    });

    return { allowed: true, device: created };
  }

  /**
   * Returns live device-limit state for the user referenced by a device-limit challenge cookie.
   */
  async getDeviceLimitStatusForUser(
    userId: string,
  ): Promise<DeviceLimitBlockedResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        lastDeviceSelfRemovedAt: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid or expired device challenge.');
    }

    const activeDevices = await this.prisma.device.findMany({
      where: { userId: user.id, status: DeviceStatus.ACTIVE },
      orderBy: [{ lastActiveAt: 'desc' }, { createdAt: 'desc' }],
    });

    return buildDeviceLimitPayload({
      role: user.role,
      activeDevices,
      lastDeviceSelfRemovedAt: user.lastDeviceSelfRemovedAt,
      now: this.clock.now(),
    });
  }

  /**
   * Lists active Registered Devices and cooldown status for the authenticated user.
   */
  async listUserDevices(
    authUser: CurrentUser,
    currentDeviceId: string | null,
  ): Promise<DeviceListResponse> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: authUser.id },
      select: {
        role: true,
        lastDeviceSelfRemovedAt: true,
      },
    });

    const devices = await this.prisma.device.findMany({
      where: { userId: authUser.id, status: DeviceStatus.ACTIVE },
      orderBy: [{ lastActiveAt: 'desc' }, { createdAt: 'desc' }],
    });

    const cooldown = computeSelfRemovalCooldown(
      user.role,
      user.lastDeviceSelfRemovedAt,
      this.clock.now(),
    );

    return {
      exempt: user.role !== UserRole.STUDENT,
      maxDevices: MAX_STUDENT_REGISTERED_DEVICES,
      devices: devices.map((device) =>
        toRegisteredDevice(device, currentDeviceId),
      ),
      canSelfRemove: cooldown.canSelfRemove,
      lastSelfRemovedAt: cooldown.lastSelfRemovedAt,
      nextSelfRemovalAvailableAt: cooldown.nextSelfRemovalAvailableAt,
    };
  }

  /**
   * Self-removes one active Registered Device, revokes its RefreshSessions immediately,
   * and enforces the 30-day self-removal cooldown for Students.
   */
  async selfRemoveDevice(
    userId: string,
    targetDeviceId: string,
    currentDeviceId: string | null,
  ): Promise<SelfRemoveDeviceResponse> {
    const now = this.clock.now();

    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          role: true,
          lastDeviceSelfRemovedAt: true,
        },
      });
      if (!user) {
        throw new UnauthorizedException('User account not found.');
      }

      const cooldown = computeSelfRemovalCooldown(
        user.role,
        user.lastDeviceSelfRemovedAt,
        now,
      );
      if (user.role === UserRole.STUDENT && !cooldown.canSelfRemove) {
        throw new ForbiddenException({
          statusCode: 403,
          error: 'Forbidden',
          code: DEVICE_ERROR_CODES.DEVICE_SELF_REMOVAL_COOLDOWN,
          message:
            'يمكنك إزالة جهاز واحد فقط كل 30 يوماً. للمساعدة في إعادة تعيين الأجهزة، يرجى التواصل مع الدعم الفني لطلب إعادة تعيين من المسؤول.',
          lastSelfRemovedAt: cooldown.lastSelfRemovedAt,
          nextSelfRemovalAvailableAt: cooldown.nextSelfRemovalAvailableAt,
        });
      }

      await revokeDevicesInTx(tx, userId, [{ id: targetDeviceId }], now);

      let recordedRemovalAt: Date | null = user.lastDeviceSelfRemovedAt;
      if (user.role === UserRole.STUDENT) {
        await tx.user.update({
          where: { id: userId },
          data: { lastDeviceSelfRemovedAt: now },
        });
        recordedRemovalAt = now;
      }

      const nextCooldown = computeSelfRemovalCooldown(
        user.role,
        recordedRemovalAt,
        now,
      );

      return {
        ok: true,
        removedDeviceId: targetDeviceId,
        removedCurrentDevice: currentDeviceId === targetDeviceId,
        lastSelfRemovedAt: nextCooldown.lastSelfRemovedAt,
        nextSelfRemovalAvailableAt: nextCooldown.nextSelfRemovalAvailableAt,
      };
    });
  }
}

/** Caller holds the user row lock. A stale or foreign selection rolls back the whole transaction. */
export async function revokeDevicesInTx(
  tx: Prisma.TransactionClient,
  userId: string,
  devices: { id: string; registrationVersion?: number }[],
  revokedAt: Date,
) {
  const revoked = await tx.device.updateMany({
    where: { userId, OR: devices, status: DeviceStatus.ACTIVE },
    data: { status: DeviceStatus.REVOKED, revokedAt },
  });
  if (revoked.count !== devices.length) {
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: DEVICE_ERROR_CODES.DEVICE_NOT_FOUND,
      message: 'الجهاز المطلوب غير موجود أو تمت إزالته بالفعل.',
    });
  }

  const ids = { in: devices.map((device) => device.id) };
  await tx.playbackSession.deleteMany({ where: { deviceId: ids } });
  await tx.refreshSession.updateMany({
    where: { userId, deviceId: ids, revokedAt: null },
    data: { revokedAt },
  });
}
