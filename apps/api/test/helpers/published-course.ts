import type { PrismaService } from '../../src/prisma/prisma.service';
import type { studentClient } from './student-client';

export async function publishedCourse(
  prisma: PrismaService,
  client: ReturnType<typeof studentClient>,
  name = 'teacher',
) {
  const cookie = await client.signIn(name);
  const { id } = await prisma.user.update({
    where: { email: name + '@mo3afer.com' },
    data: {
      role: 'TEACHER',
      onboardingCompletedAt: new Date(),
      teacherProfile: { create: {} },
      teacherApplication: { create: { status: 'APPROVED' } },
    },
  });
  const { gradeId, trackId } = await prisma.gradeTrack.findFirstOrThrow();
  const course = await prisma.course.create({
    data: {
      teacher: { connect: { id } },
      academicYear: '2026/2027',
      title: 'الفيزياء',
      status: 'PUBLISHED',
      subjectOffering: {
        create: {
          gradeId,
          trackId,
          sortOrder: 1,
          subjectId: (
            await prisma.subject.create({
              data: { slug: name, nameAr: 'الفيزياء', sortOrder: 1 },
            })
          ).id,
        },
      },
      sections: {
        create: {
          title: 'الحركة',
          sortOrder: 1,
          lectures: {
            create: [
              { title: 'السرعة', sortOrder: 1, pricePiasters: 3005 },
              { title: 'مقدمة', sortOrder: 2, isFree: true },
            ],
          },
        },
      },
    },
    include: {
      sections: { include: { lectures: { orderBy: { sortOrder: 'asc' } } } },
    },
  });
  const [lecture, free] = course.sections[0].lectures;
  const coursePackage = await prisma.package.create({
    data: {
      courseId: course.id,
      name: 'باقة الحركة',
      pricePiasters: 4005,
      lectures: { create: { lectureId: lecture.id } },
    },
  });
  return { id, cookie, lecture, free, coursePackage };
}
