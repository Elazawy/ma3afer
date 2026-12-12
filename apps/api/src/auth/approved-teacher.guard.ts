import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TEACHER_APPLICATION_ERROR_CODES } from '@ma3afer/shared';
import {
  IS_PUBLIC_KEY,
  REQUIRE_APPROVED_TEACHER_KEY,
  type RequestWithAuth,
} from './decorators';

@Injectable()
export class ApprovedTeacherGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requireApproved = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_APPROVED_TEACHER_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requireApproved) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const user = request.authUser;
    if (
      !user ||
      user.role !== 'TEACHER' ||
      user.teacherApplicationStatus !== 'APPROVED'
    ) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: TEACHER_APPLICATION_ERROR_CODES.TEACHER_APPROVAL_REQUIRED,
        message:
          'يتطلب الوصول إلى لوحة تحكم المعلم موافقة الإدارة على طلب الانضمام أولاً.',
      });
    }

    return true;
  }
}
