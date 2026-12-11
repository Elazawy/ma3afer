import { ApiProperty } from '@nestjs/swagger';
import {
  DEVICE_ERROR_CODES,
  type DeviceLimitBlockedResponse,
  type DeviceListResponse,
  type RegisteredDevice,
  type SelfRemoveDeviceInput,
  type SelfRemoveDeviceResponse,
} from '@ma3afer/shared';

export class RegisteredDeviceDto implements RegisteredDevice {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Chrome · Windows' })
  label!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Mozilla/5.0' })
  userAgent!: string | null;

  @ApiProperty({ format: 'date-time' })
  lastActiveAt!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ example: true })
  isCurrent!: boolean;
}

export class DeviceListResponseDto implements DeviceListResponse {
  @ApiProperty({ example: false })
  exempt!: boolean;

  @ApiProperty({ example: 2 })
  maxDevices!: number;

  @ApiProperty({ type: [RegisteredDeviceDto] })
  devices!: RegisteredDeviceDto[];

  @ApiProperty({ example: true })
  canSelfRemove!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastSelfRemovedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  nextSelfRemovalAvailableAt!: string | null;
}

export class DeviceLimitBlockedResponseDto implements DeviceLimitBlockedResponse {
  @ApiProperty({
    enum: [DEVICE_ERROR_CODES.DEVICE_LIMIT_REACHED],
    example: DEVICE_ERROR_CODES.DEVICE_LIMIT_REACHED,
  })
  code!: typeof DEVICE_ERROR_CODES.DEVICE_LIMIT_REACHED;

  @ApiProperty({
    example:
      'تم الوصول إلى الحد الأقصى للأجهزة المسجلة (جهازان). يرجى إزالة أحد الأجهزة المسجلة للمتابعة.',
  })
  message!: string;

  @ApiProperty({ example: 2 })
  maxDevices!: number;

  @ApiProperty({ type: [RegisteredDeviceDto] })
  activeDevices!: RegisteredDeviceDto[];

  @ApiProperty({ example: true })
  canSelfRemove!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastSelfRemovedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  nextSelfRemovalAvailableAt!: string | null;

  @ApiProperty({ example: false })
  canSignInNow!: boolean;
}

export class SelfRemoveDeviceInputDto implements SelfRemoveDeviceInput {
  @ApiProperty({ format: 'uuid' })
  deviceId!: string;
}

export class SelfRemoveDeviceResponseDto implements SelfRemoveDeviceResponse {
  @ApiProperty({ enum: [true], example: true })
  ok!: true;

  @ApiProperty({ format: 'uuid' })
  removedDeviceId!: string;

  @ApiProperty({ example: false })
  removedCurrentDevice!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastSelfRemovedAt!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  nextSelfRemovalAvailableAt!: string | null;
}
