import {
  ConflictException,
  Controller,
  Get,
  Header,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiQuery,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentUser as User } from '@ma3afer/shared';
import { CurrentUser, Roles } from '../auth/decorators';
import { UserRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

class NotificationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  messageAr!: string;

  @ApiProperty()
  href!: string;

  @ApiProperty()
  linkLabelAr!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;
}

@ApiTags('student')
@Controller('student/notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(UserRole.STUDENT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getStudentNotifications',
    summary: 'List the signed-in Student’s notifications, newest first',
  })
  @ApiQuery({
    name: 'expectedUserId',
    required: false,
    type: String,
    format: 'uuid',
  })
  @ApiConflictResponse({
    description: 'Session changed since Student home loaded',
  })
  @ApiOkResponse({ type: [NotificationDto] })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({ description: 'Onboarded Student required' })
  list(
    @CurrentUser() user: User,
    @Query('expectedUserId') expectedUserId?: string,
  ): Promise<NotificationDto[]> {
    if (expectedUserId !== undefined && expectedUserId !== user.id) {
      throw new ConflictException('Student session changed');
    }
    return this.prisma.notification.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        messageAr: true,
        href: true,
        linkLabelAr: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }
}
