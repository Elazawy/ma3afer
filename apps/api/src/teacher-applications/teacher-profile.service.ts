import { Injectable, NotFoundException } from '@nestjs/common';
import type { PublicTeacherProfile, TeacherProfile } from '@ma3afer/shared';
import { PrismaService } from '../prisma/prisma.service';

const profileFields = { bio: true, introVideoUrl: true } as const;

@Injectable()
export class TeacherProfileService {
  constructor(private readonly prisma: PrismaService) {}

  saveProfile(
    userId: string,
    profile: TeacherProfile,
  ): Promise<TeacherProfile> {
    return this.prisma.teacherProfile.upsert({
      where: { userId },
      create: { userId, ...profile },
      update: profile,
      select: profileFields,
    });
  }

  async getPublicProfile(id: string): Promise<PublicTeacherProfile> {
    const teacher = await this.prisma.user.findUnique({
      where: {
        id,
        role: 'TEACHER',
        teacherApplication: { status: 'APPROVED' },
      },
      select: {
        id: true,
        displayName: true,
        teacherProfile: { select: profileFields },
        courses: {
          where: { status: 'PUBLISHED' },
          orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
          select: {
            id: true,
            title: true,
            sections: {
              orderBy: { sortOrder: 'asc' },
              select: {
                lectures: {
                  where: { isPublished: true, isFree: true },
                  orderBy: { sortOrder: 'asc' },
                  select: { id: true, title: true },
                },
              },
            },
          },
        },
      },
    });
    if (!teacher) throw new NotFoundException('صفحة المعلم غير متاحة.');
    return {
      id: teacher.id,
      displayName: teacher.displayName,
      bio: teacher.teacherProfile?.bio ?? null,
      introVideoUrl: teacher.teacherProfile?.introVideoUrl ?? null,
      courses: teacher.courses.map(({ id, title, sections }) => ({
        id,
        title,
        freePreviews: sections.flatMap((section) => section.lectures),
      })),
    };
  }
}
