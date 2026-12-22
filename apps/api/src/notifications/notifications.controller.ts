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

@ApiTags('notifications')
@ApiQuery({
  name: 'expectedUserId',
  required: false,
  type: String,
  format: 'uuid',
})
@ApiConflictResponse({ description: 'Session changed since the page loaded' })
@ApiOkResponse({ type: [NotificationDto] })
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@Controller()
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('student/notifications')
  @ApiTags('student')
  @Roles(UserRole.STUDENT)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getStudentNotifications',
    summary: 'List the signed-in Student’s notifications, newest first',
  })
  @ApiForbiddenResponse({ description: 'Onboarded Student required' })
  listStudentNotifications(
    @CurrentUser() user: User,
    @Query('expectedUserId') expectedUserId?: string,
  ) {
    return this.list(user, expectedUserId);
  }

  @Get('notifications')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getNotifications',
    summary: 'List the signed-in account’s notifications, newest first',
  })
  @ApiForbiddenResponse({ description: 'Onboarding required' })
  list(
    @CurrentUser() user: User,
    @Query('expectedUserId') expectedUserId?: string,
  ): Promise<NotificationDto[]> {
    if (expectedUserId !== undefined && expectedUserId !== user.id) {
      throw new ConflictException('Account session changed');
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
