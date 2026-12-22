import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { File as TestFile } from 'node:buffer';
import { createHash, webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  BunnyDirectUploadAuthorization,
  BunnyStorageDirectUploadAuthorization,
  CourseLectureItem,
  CoursePackage,
  CourseSection,
  CurrentUser,
  LectureVideoViewCount,
  PermittedSubjectOfferingItem,
  TeacherCourse,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type {
  CourseLectureMutationApiResult,
  CourseOutlineMutationApiResult,
  CourseSectionMutationApiResult,
  LectureAttachmentUploadApiResult,
  LectureItemMutationApiResult,
  LectureVideoUploadApiResult,
  TeacherAttachmentAccessApiResult,
  TeacherCourseDetailFetchResult,
  TeacherCourseMutationApiResult,
  TeacherLectureQuizDetailApiResult,
  TeacherLectureQuizMutationApiResult,
  TeacherVideoPlaybackApiResult,
} from '@/lib/api/teacher-courses';
import type {
  BunnyStorageUploadResult,
  UploadFileToBunnyStorageParams,
  UploadPdfToBunnyStorageParams,
} from '@/lib/media/bunny-storage-upload';
import type {
  BunnyTusUploadResult,
  UploadVideoToBunnyTusParams,
} from '@/lib/media/bunny-tus-upload';
import { TeacherCourseEditorView } from './TeacherCourseEditorView';

const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();
const mockFetchTeacherCourse =
  vi.fn<(courseId: string) => Promise<TeacherCourseDetailFetchResult>>();
const mockUpdateTeacherCourseDraft =
  vi.fn<
    (
      courseId: string,
      payload: unknown,
    ) => Promise<TeacherCourseMutationApiResult>
  >();
const mockSubmitTeacherCourse =
  vi.fn<(courseId: string) => Promise<TeacherCourseMutationApiResult>>();
const mockReturnTeacherCourseToDraft =
  vi.fn<(courseId: string) => Promise<TeacherCourseMutationApiResult>>();
const mockUnpublishTeacherCourse =
  vi.fn<(courseId: string) => Promise<TeacherCourseMutationApiResult>>();
const mockRepublishTeacherCourse =
  vi.fn<(courseId: string) => Promise<TeacherCourseMutationApiResult>>();
const mockCreateCourseSection =
  vi.fn<
    (
      courseId: string,
      payload: unknown,
    ) => Promise<CourseSectionMutationApiResult>
  >();
const mockUpdateCourseSection =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      payload: unknown,
    ) => Promise<CourseSectionMutationApiResult>
  >();
const mockReorderCourseSections =
  vi.fn<
    (
      courseId: string,
      payload: unknown,
    ) => Promise<CourseOutlineMutationApiResult>
  >();
const mockCreateSectionLecture =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      payload: unknown,
    ) => Promise<CourseLectureMutationApiResult>
  >();
const mockUpdateSectionLecture =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      payload: unknown,
    ) => Promise<CourseLectureMutationApiResult>
  >();
const mockReorderSectionLectures =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      payload: unknown,
    ) => Promise<CourseOutlineMutationApiResult>
  >();
const mockCreateLectureVideoItem =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      payload: unknown,
    ) => Promise<LectureVideoUploadApiResult>
  >();
const mockCompleteLectureVideoUpload =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
    ) => Promise<LectureItemMutationApiResult>
  >();
const mockFailLectureVideoUpload =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
      payload: unknown,
    ) => Promise<LectureItemMutationApiResult>
  >();
const mockRetryLectureVideoUpload =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
      payload: unknown,
    ) => Promise<LectureVideoUploadApiResult>
  >();
const mockSyncLectureVideoStatus =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
    ) => Promise<LectureItemMutationApiResult>
  >();
const mockAuthorizeTeacherVideoPlayback =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
    ) => Promise<TeacherVideoPlaybackApiResult>
  >();
const mockReorderLectureItems =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      payload: unknown,
    ) => Promise<CourseOutlineMutationApiResult>
  >();
const mockUploadVideoToBunnyTus =
  vi.fn<
    (params: UploadVideoToBunnyTusParams) => Promise<BunnyTusUploadResult>
  >();
const mockCreateLectureAttachmentItem =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      payload: unknown,
    ) => Promise<LectureAttachmentUploadApiResult>
  >();
const mockCompleteLectureAttachmentUpload =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
      payload: unknown,
    ) => Promise<LectureItemMutationApiResult>
  >();
const mockFailLectureAttachmentUpload =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
      payload: unknown,
    ) => Promise<LectureItemMutationApiResult>
  >();
const mockRetryLectureAttachmentUpload =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
      payload: unknown,
    ) => Promise<LectureAttachmentUploadApiResult>
  >();
const mockAuthorizeTeacherAttachmentAccess =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
    ) => Promise<TeacherAttachmentAccessApiResult>
  >();
const mockCreateLectureQuizItem =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      payload: unknown,
    ) => Promise<TeacherLectureQuizMutationApiResult>
  >();
const mockGetTeacherLectureQuiz =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
    ) => Promise<TeacherLectureQuizDetailApiResult>
  >();
const mockUpdateLectureQuizItem =
  vi.fn<
    (
      courseId: string,
      sectionId: string,
      lectureId: string,
      itemId: string,
      payload: unknown,
    ) => Promise<TeacherLectureQuizMutationApiResult>
  >();
const mockUploadPdfToBunnyStorage =
  vi.fn<
    (params: UploadPdfToBunnyStorageParams) => Promise<BunnyStorageUploadResult>
  >();
const mockUploadFileToBunnyStorage =
  vi.fn<
    (
      params: UploadFileToBunnyStorageParams,
    ) => Promise<BunnyStorageUploadResult>
  >();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/teacher-courses', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/teacher-courses')>()),
  fetchTeacherCourse: (courseId: string) => mockFetchTeacherCourse(courseId),
  updateTeacherCourseDraft: (courseId: string, payload: unknown) =>
    mockUpdateTeacherCourseDraft(courseId, payload),
  submitTeacherCourse: (courseId: string) => mockSubmitTeacherCourse(courseId),
  returnTeacherCourseToDraft: (courseId: string) =>
    mockReturnTeacherCourseToDraft(courseId),
  unpublishTeacherCourse: (courseId: string) =>
    mockUnpublishTeacherCourse(courseId),
  republishTeacherCourse: (courseId: string) =>
    mockRepublishTeacherCourse(courseId),
  createCourseSection: (courseId: string, payload: unknown) =>
    mockCreateCourseSection(courseId, payload),
  updateCourseSection: (
    courseId: string,
    sectionId: string,
    payload: unknown,
  ) => mockUpdateCourseSection(courseId, sectionId, payload),
  reorderCourseSections: (courseId: string, payload: unknown) =>
    mockReorderCourseSections(courseId, payload),
  createSectionLecture: (
    courseId: string,
    sectionId: string,
    payload: unknown,
  ) => mockCreateSectionLecture(courseId, sectionId, payload),
  updateSectionLecture: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    payload: unknown,
  ) => mockUpdateSectionLecture(courseId, sectionId, lectureId, payload),
  reorderSectionLectures: (
    courseId: string,
    sectionId: string,
    payload: unknown,
  ) => mockReorderSectionLectures(courseId, sectionId, payload),
  createLectureVideoItem: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    payload: unknown,
  ) => mockCreateLectureVideoItem(courseId, sectionId, lectureId, payload),
  completeLectureVideoUpload: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
  ) => mockCompleteLectureVideoUpload(courseId, sectionId, lectureId, itemId),
  failLectureVideoUpload: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
    payload: unknown,
  ) =>
    mockFailLectureVideoUpload(courseId, sectionId, lectureId, itemId, payload),
  retryLectureVideoUpload: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
    payload: unknown,
  ) =>
    mockRetryLectureVideoUpload(
      courseId,
      sectionId,
      lectureId,
      itemId,
      payload,
    ),
  syncLectureVideoStatus: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
  ) => mockSyncLectureVideoStatus(courseId, sectionId, lectureId, itemId),
  authorizeTeacherVideoPlayback: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
  ) =>
    mockAuthorizeTeacherVideoPlayback(courseId, sectionId, lectureId, itemId),
  reorderLectureItems: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    payload: unknown,
  ) => mockReorderLectureItems(courseId, sectionId, lectureId, payload),
  createLectureAttachmentItem: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    payload: unknown,
  ) => mockCreateLectureAttachmentItem(courseId, sectionId, lectureId, payload),
  completeLectureAttachmentUpload: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
    payload: unknown,
  ) =>
    mockCompleteLectureAttachmentUpload(
      courseId,
      sectionId,
      lectureId,
      itemId,
      payload,
    ),
  failLectureAttachmentUpload: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
    payload: unknown,
  ) =>
    mockFailLectureAttachmentUpload(
      courseId,
      sectionId,
      lectureId,
      itemId,
      payload,
    ),
  retryLectureAttachmentUpload: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
    payload: unknown,
  ) =>
    mockRetryLectureAttachmentUpload(
      courseId,
      sectionId,
      lectureId,
      itemId,
      payload,
    ),
  authorizeTeacherAttachmentAccess: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
  ) =>
    mockAuthorizeTeacherAttachmentAccess(
      courseId,
      sectionId,
      lectureId,
      itemId,
    ),
  createLectureQuizItem: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    payload: unknown,
  ) => mockCreateLectureQuizItem(courseId, sectionId, lectureId, payload),
  getTeacherLectureQuiz: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
  ) => mockGetTeacherLectureQuiz(courseId, sectionId, lectureId, itemId),
  updateLectureQuizItem: (
    courseId: string,
    sectionId: string,
    lectureId: string,
    itemId: string,
    payload: unknown,
  ) =>
    mockUpdateLectureQuizItem(courseId, sectionId, lectureId, itemId, payload),
  createLectureQuizImageUpload: vi.fn(),
  completeLectureQuizImageUpload: vi.fn(),
  failLectureQuizImageUpload: vi.fn(),
}));

vi.mock('@/lib/media/bunny-tus-upload', () => ({
  uploadVideoToBunnyTus: (params: UploadVideoToBunnyTusParams) =>
    mockUploadVideoToBunnyTus(params),
}));

vi.mock('@/lib/media/bunny-storage-upload', () => ({
  uploadPdfToBunnyStorage: (params: UploadPdfToBunnyStorageParams) =>
    mockUploadPdfToBunnyStorage(params),
  uploadFileToBunnyStorage: (params: UploadFileToBunnyStorageParams) =>
    mockUploadFileToBunnyStorage(params),
}));

const APPROVED_TEACHER: CurrentUser = {
  id: '550e8400-e29b-41d4-a716-446655440010',
  email: 'teacher@mo3afer.com',
  displayName: 'أستاذ حسن',
  avatarUrl: null,
  role: 'TEACHER',
  onboardingCompleted: true,
  teacherApplicationStatus: 'APPROVED',
};

const PHYSICS_SCIENCE_OFFERING: PermittedSubjectOfferingItem = {
  id: '40000000-0000-4000-8000-000000000001',
  subjectId: '30000000-0000-4000-8000-000000000001',
  gradeId: '10000000-0000-4000-8000-000000000003',
  trackId: '20000000-0000-4000-8000-000000000003',
  subject: {
    id: '30000000-0000-4000-8000-000000000001',
    slug: 'physics',
    nameAr: 'الفيزياء',
    sortOrder: 1,
  },
  grade: {
    id: '10000000-0000-4000-8000-000000000003',
    slug: 'secondary-3',
    nameAr: 'الصف الثالث الثانوي',
    sortOrder: 3,
  },
  track: {
    id: '20000000-0000-4000-8000-000000000003',
    slug: 'scientific-sciences',
    nameAr: 'علمي علوم',
    system: 'GENERAL_SECONDARY',
    sortOrder: 3,
  },
};

const PHYSICS_MATH_OFFERING: PermittedSubjectOfferingItem = {
  id: '40000000-0000-4000-8000-000000000002',
  subjectId: '30000000-0000-4000-8000-000000000001',
  gradeId: '10000000-0000-4000-8000-000000000003',
  trackId: '20000000-0000-4000-8000-000000000004',
  subject: PHYSICS_SCIENCE_OFFERING.subject,
  grade: PHYSICS_SCIENCE_OFFERING.grade,
  track: {
    id: '20000000-0000-4000-8000-000000000004',
    slug: 'scientific-math',
    nameAr: 'علمي رياضة',
    system: 'GENERAL_SECONDARY',
    sortOrder: 4,
  },
};

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_1_ID = '80000000-0000-4000-8000-000000000001';
const SECTION_2_ID = '80000000-0000-4000-8000-000000000002';
const LECTURE_1_ID = '90000000-0000-4000-8000-000000000001';
const LECTURE_2_ID = '90000000-0000-4000-8000-000000000002';

const SAMPLE_FREE_LECTURE = {
  id: LECTURE_1_ID,
  sectionId: SECTION_1_ID,
  title: 'مقدمة التيار الكهربي',
  isFree: true,
  pricePiasters: null,
  sortOrder: 1,
  isPublished: true,
  unpublishedAt: null,
  unpublishReason: null,
  items: [] as CourseLectureItem[],
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

const SAMPLE_PAID_LECTURE = {
  id: LECTURE_2_ID,
  sectionId: SECTION_1_ID,
  title: 'قانون أوم للدائرة المغلقة',
  isFree: false,
  pricePiasters: 2500,
  sortOrder: 2,
  isPublished: true,
  unpublishedAt: null,
  unpublishReason: null,
  items: [] as CourseLectureItem[],
  createdAt: '2026-12-14T10:05:00.000Z',
  updatedAt: '2026-12-14T10:05:00.000Z',
};

const SAMPLE_SECTIONS: CourseSection[] = [
  {
    id: SECTION_1_ID,
    courseId: COURSE_ID,
    title: 'الوحدة الأولى: الكهربية',
    sortOrder: 1,
    lectures: [SAMPLE_FREE_LECTURE, SAMPLE_PAID_LECTURE],
    createdAt: '2026-12-14T09:55:00.000Z',
    updatedAt: '2026-12-14T10:05:00.000Z',
  },
  {
    id: SECTION_2_ID,
    courseId: COURSE_ID,
    title: 'الوحدة الثانية: المغناطيسية',
    sortOrder: 2,
    lectures: [],
    createdAt: '2026-12-14T10:10:00.000Z',
    updatedAt: '2026-12-14T10:10:00.000Z',
  },
];

const SAMPLE_COURSE: TeacherCourse = {
  id: COURSE_ID,
  title: 'فيزياء الكهربية — المسودة الأولى',
  description: 'شرح الفصل الأول بالتفصيل.',
  academicYear: '2026/2027',
  status: 'DRAFT',
  subjectOfferingId: PHYSICS_SCIENCE_OFFERING.id,
  subjectOffering: PHYSICS_SCIENCE_OFFERING,
  submittedAt: null,
  reviewedAt: null,
  rejectionReason: null,
  adminApprovedAt: null,
  publishedAt: null,
  unpublishedAt: null,
  unpublishedByRole: null,
  unpublishReason: null,
  createdAt: '2026-12-13T18:00:00.000Z',
  updatedAt: '2026-12-13T18:00:00.000Z',
};

describe('TeacherCourseEditorView', () => {
  const messages = getMessages('ar');
  const copy = messages.teacherCourses;

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchCurrentSession.mockResolvedValue({
      state: 'authenticated',
      user: APPROVED_TEACHER,
    });
  });

  async function stubCourseEditorApi(
    mutation: (request: Request) => Response | Promise<Response>,
    {
      course = SAMPLE_COURSE,
      packages = [],
      minLecturePricePiasters = 1000,
    }: {
      course?: TeacherCourse;
      packages?: CoursePackage[];
      minLecturePricePiasters?: number;
    } = {},
  ) {
    const courses = await vi.importActual<
      typeof import('@/lib/api/teacher-courses')
    >('@/lib/api/teacher-courses');
    const auth =
      await vi.importActual<typeof import('@/lib/api/auth')>('@/lib/api/auth');
    mockFetchTeacherCourse.mockImplementationOnce(courses.fetchTeacherCourse);
    mockFetchCurrentSession.mockImplementationOnce(auth.fetchCurrentSession);
    vi.stubGlobal('fetch', (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === '/auth/me')
        return Promise.resolve(Response.json(APPROVED_TEACHER));
      if (path === '/teacher/courses/' + COURSE_ID) {
        return Promise.resolve(
          Response.json({
            course,
            permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
            sections: SAMPLE_SECTIONS,
            packages,
            minLecturePricePiasters,
            approvedCoursesCount: course.status === 'PUBLISHED' ? 1 : 0,
          }),
        );
      }
      return Promise.resolve(mutation(request));
    });
  }

  it('retries a failed Video View Count report and refreshes it on reopening the Lecture', async () => {
    const path = `/teacher/courses/${COURSE_ID}/lectures/${LECTURE_2_ID}/view-counts`;
    let viewCount: number | undefined;
    await stubCourseEditorApi(
      (request) => {
        if (request.method !== 'GET' || new URL(request.url).pathname !== path)
          return new Response(null, { status: 404 });
        if (viewCount === undefined) return new Response(null, { status: 503 });
        return Response.json([
          {
            id: 'a0000000-0000-4000-8000-000000000001',
            title: 'المقاومة',
            viewCount,
          },
          {
            id: 'a0000000-0000-4000-8000-000000000002',
            title: 'فرق الجهد',
            viewCount: 0,
          },
        ]);
      },
      { course: { ...SAMPLE_COURSE, status: 'PUBLISHED' } },
    );
    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    const toggle = await screen.findByRole('button', {
      name: /مشاهدات الفيديوهات.*قانون أوم/,
    });
    fireEvent.click(toggle);
    expect(await screen.findByText('تعذّر تحميل المشاهدات.')).toBeVisible();
    viewCount = 3;
    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    expect(
      await screen.findByRole('row', { name: 'المقاومة 3' }),
    ).toBeVisible();
    expect(screen.getByRole('row', { name: 'فرق الجهد 0' })).toBeVisible();
    fireEvent.click(toggle);
    expect(
      screen.queryByRole('table', { name: 'مشاهدات الفيديوهات' }),
    ).toBeNull();
    viewCount = 4;
    fireEvent.click(toggle);
    expect(
      await screen.findByRole('row', { name: 'المقاومة 4' }),
    ).toBeVisible();
  });

  it('opens the selected Student’s RTL report, clears it on Package changes and rechecks access on return', async () => {
    const student = {
      id: 'd0000000-0000-4000-8000-000000000001',
      fullNameAr: 'سارة علي',
    };
    const pkg = {
      id: 'c0000000-0000-4000-8000-000000000001',
      name: 'باقة نوفمبر',
      pricePiasters: 2550,
      lectureIds: [LECTURE_1_ID],
    };
    const path = `/teacher/courses/${COURSE_ID}/students`;
    const failed = {
      number: 1,
      correctCount: 0,
      questionCount: 2,
      passed: false,
    };
    const lecture = {
      id: LECTURE_1_ID,
      sectionTitle: 'الكهرباء',
      title: 'المقاومة',
      completed: false,
      videos: [
        { id: LECTURE_1_ID, title: 'الشرح', watchedPercent: 25, started: true },
        {
          id: LECTURE_2_ID,
          title: 'البداية',
          watchedPercent: 0,
          started: true,
        },
        { id: COURSE_ID, title: 'المثال', watchedPercent: 0, started: false },
      ],
      quizzes: [
        { id: COURSE_ID, title: 'مراجعة', attempts: [] },
        { id: LECTURE_1_ID, title: 'تدريب', attempts: [failed] },
        {
          id: LECTURE_2_ID,
          title: 'تقييم',
          attempts: [
            { ...failed, number: 2, correctCount: 2, passed: true },
            failed,
          ],
        },
      ],
    };
    let denied = false;
    let expanded = false;
    await stubCourseEditorApi(
      (request) => {
        const url = new URL(request.url);
        if (
          url.pathname === `/teacher/courses/${COURSE_ID}/packages/${pkg.id}` &&
          request.method === 'PUT'
        ) {
          expanded = true;
          return Response.json({
            ...pkg,
            lectureIds: [LECTURE_1_ID, LECTURE_2_ID],
          });
        }
        if (url.pathname === path)
          return Response.json({ count: 1, students: [student] });
        if (denied || url.pathname !== `${path}/${student.id}/report`)
          return new Response(null, { status: 404 });
        const filtered = url.searchParams.get('packageId') === pkg.id;
        return Response.json({
          studentName: student.fullNameAr,
          courseTitle: SAMPLE_COURSE.title,
          packageName: filtered ? pkg.name : null,
          lectures:
            filtered && !expanded
              ? [lecture]
              : [
                  lecture,
                  {
                    id: LECTURE_2_ID,
                    sectionTitle: 'الكهرباء',
                    title: 'التيار',
                    completed: true,
                    videos: [
                      {
                        id: COURSE_ID,
                        title: 'التطبيق',
                        watchedPercent: 95,
                        started: true,
                      },
                    ],
                    quizzes: [],
                  },
                ],
        });
      },
      { course: { ...SAMPLE_COURSE, status: 'PUBLISHED' }, packages: [pkg] },
    );
    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'الطلاب المسجلون' }),
    );
    const panel = within(
      screen.getByRole('region', { name: 'الطلاب المسجلون' }),
    );
    const open = async () =>
      fireEvent.click(
        await panel.findByRole('button', { name: /عرض التقرير.*سارة علي/ }),
      );
    await open();
    const report = await panel.findByRole('region', {
      name: /تقرير التقدم.*سارة علي/,
    });
    expect(report.closest('[dir]')).toHaveAttribute('dir', 'rtl');
    expect(report).toHaveTextContent(SAMPLE_COURSE.title);
    expect(report).toHaveTextContent(/المقاومة.*25%.*التيار.*مكتملة/);
    expect(report).toHaveTextContent(
      /البداية.*قيد المشاهدة.*المثال.*لم يبدأ المشاهدة/,
    );
    expect(report).toHaveTextContent(/مراجعة.*لا توجد محاولة مصححة/);
    expect(report).toHaveTextContent(/تدريب.*لم يجتز.*0\/2/);
    expect(report).toHaveTextContent(/تقييم.*اجتاز.*2\/2.*0\/2/);
    fireEvent.change(panel.getByRole('combobox'), {
      target: { value: pkg.id },
    });
    expect(report).not.toBeInTheDocument();
    await open();
    const scoped = await panel.findByRole('region', { name: /تقرير التقدم/ });
    expect(scoped).toHaveTextContent(pkg.name);
    expect(scoped).not.toHaveTextContent('التيار');
    const editor = within(screen.getByRole('region', { name: 'باقات الكورس' }));
    fireEvent.click(editor.getByRole('button', { name: 'تعديل باقة نوفمبر' }));
    fireEvent.click(
      editor.getByRole('checkbox', { name: SAMPLE_PAID_LECTURE.title }),
    );
    fireEvent.click(editor.getByRole('button', { name: 'حفظ الباقة' }));
    expect(await panel.findByText('التيار')).toBeVisible();
    fireEvent.click(
      panel.getByRole('button', { name: 'العودة إلى قائمة الطلاب' }),
    );
    denied = true;
    await open();
    expect(await panel.findByRole('alert')).toHaveTextContent(
      'تعذّر تحميل التقرير',
    );
    expect(panel.queryByText('المقاومة')).toBeNull();
  });

  it('shows current Students and counts when switching between the Course and Packages', async () => {
    const first = {
      id: 'c0000000-0000-4000-8000-000000000001',
      name: 'باقة نوفمبر',
      pricePiasters: 2550,
      lectureIds: [LECTURE_1_ID],
    };
    const second = {
      ...first,
      id: 'c0000000-0000-4000-8000-000000000002',
      name: 'باقة ديسمبر',
    };
    const sara = {
      id: 'd0000000-0000-4000-8000-000000000001',
      fullNameAr: 'سارة علي',
    };
    const omar = {
      id: 'd0000000-0000-4000-8000-000000000002',
      fullNameAr: 'عمر حسن',
    };
    await stubCourseEditorApi(
      (request) => {
        const url = new URL(request.url);
        if (url.pathname !== `/teacher/courses/${COURSE_ID}/students`)
          return new Response(null, { status: 404 });
        const id = url.searchParams.get('packageId');
        if (id === first.id)
          return Response.json({ count: 1, students: [sara] });
        if (id === second.id) return Response.json({ count: 0, students: [] });
        return Response.json({ count: 2, students: [sara, omar] });
      },
      {
        course: { ...SAMPLE_COURSE, status: 'PUBLISHED' },
        packages: [first, second],
      },
    );
    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'الطلاب المسجلون' }),
    );
    const region = screen.getByRole('region', { name: 'الطلاب المسجلون' });
    expect(region).toHaveAttribute('dir', 'rtl');
    const panel = within(region);
    expect(await panel.findByText(omar.fullNameAr)).toBeVisible();
    expect(panel.getByRole('status')).toHaveTextContent('عدد الطلاب 2');
    const filter = panel.getByRole('combobox', { name: 'تصفية حسب الباقة' });
    const select = (value: string) =>
      fireEvent.change(filter, { target: { value } });
    select(first.id);
    expect(filter).toHaveDisplayValue(first.name);
    expect(panel.queryByText(omar.fullNameAr)).toBeNull();
    expect(await panel.findByText(sara.fullNameAr)).toBeVisible();
    expect(panel.getByRole('status')).toHaveTextContent('عدد الطلاب 1');
    select(second.id);
    expect(await panel.findByText('لا يوجد طلاب مسجلون حاليًا.')).toBeVisible();
    expect(panel.getByRole('status')).toHaveTextContent('عدد الطلاب 0');
    expect(panel.queryByRole('listitem')).toBeNull();
    select('');
    expect(filter).toHaveDisplayValue('كل طلاب الكورس');
    expect(await panel.findAllByRole('listitem')).toHaveLength(2);
  });

  it('creates a Package with Arabic EGP input, reopens it, and changes the included Lectures', async () => {
    const path = `/teacher/courses/${COURSE_ID}/packages`;
    const id = 'c0000000-0000-4000-8000-000000000001';
    const requests: unknown[] = [];
    await stubCourseEditorApi(
      async (request) => {
        const body = (await request.json()) as Record<string, unknown>;
        requests.push([request.method, new URL(request.url).pathname, body]);
        return Response.json({ id, ...body });
      },
      { minLecturePricePiasters: 3000 },
    );
    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    const panel = within(
      await screen.findByRole('region', { name: 'باقات الكورس' }),
    );
    const click = (name: string) =>
      fireEvent.click(panel.getByRole('button', { name }));
    const select = (name: string) =>
      fireEvent.click(panel.getByRole('checkbox', { name }));
    const change = (label: string, value: string) =>
      fireEvent.change(panel.getByLabelText(label), { target: { value } });
    click('إضافة باقة');
    change('اسم الباقة', 'باقة نوفمبر');
    // The platform minimum has fallen since the editor loaded.
    change('سعر الباقة بالجنيه المصري', '٢٥٫٥٠');
    select(SAMPLE_FREE_LECTURE.title);
    click('حفظ الباقة');
    expect(await panel.findByText('باقة نوفمبر')).toBeInTheDocument();
    expect(requests).toEqual([
      [
        'POST',
        path,
        {
          name: 'باقة نوفمبر',
          pricePiasters: 2550,
          lectureIds: [LECTURE_1_ID],
        },
      ],
    ]);
    click('تعديل باقة نوفمبر');
    expect(panel.getByDisplayValue('25.50')).toBeInTheDocument();
    expect(
      panel.getByRole('checkbox', { name: SAMPLE_FREE_LECTURE.title }),
    ).toBeChecked();
    select(SAMPLE_FREE_LECTURE.title);
    select(SAMPLE_PAID_LECTURE.title);
    change('اسم الباقة', 'باقة ديسمبر');
    change('سعر الباقة بالجنيه المصري', '33');
    click('حفظ الباقة');
    expect(await panel.findByText('باقة ديسمبر')).toBeInTheDocument();
    expect(panel.queryByText('باقة نوفمبر')).toBeNull();
    expect(requests[1]).toEqual([
      'PUT',
      path + '/' + id,
      { name: 'باقة ديسمبر', pricePiasters: 3300, lectureIds: [LECTURE_2_ID] },
    ]);
  });

  it('keeps the saved Package and draft edits visible when the minimum price increases', async () => {
    const saved = {
      id: 'c0000000-0000-4000-8000-000000000001',
      name: 'باقة نوفمبر',
      pricePiasters: 2550,
      lectureIds: [LECTURE_1_ID],
    };
    await stubCourseEditorApi(
      () =>
        Response.json(
          {
            code: 'PACKAGE_PRICE_BELOW_MINIMUM',
            minPricePiasters: 3000,
            message: 'Price too low',
          },
          { status: 400 },
        ),
      { course: { ...SAMPLE_COURSE, status: 'PUBLISHED' }, packages: [saved] },
    );
    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    const panel = within(
      await screen.findByRole('region', { name: 'باقات الكورس' }),
    );
    fireEvent.click(panel.getByRole('button', { name: 'تعديل باقة نوفمبر' }));
    fireEvent.change(panel.getByLabelText('اسم الباقة'), {
      target: { value: 'باقة ديسمبر' },
    });
    fireEvent.click(panel.getByRole('button', { name: 'حفظ الباقة' }));
    expect(await panel.findByRole('alert')).toHaveTextContent(
      'السعر أقل من الحد الأدنى المسموح به للمنصة: 30 ج.م',
    );
    expect(panel.getByText('باقة نوفمبر')).toBeInTheDocument();
    expect(panel.getByDisplayValue('باقة ديسمبر')).toBeInTheDocument();
  });

  it('opens the new draft after selecting another Academic Year on a published Course', async () => {
    const id = '70000000-0000-4000-8000-000000000002';
    const academicYear = '2028/2029';
    const requests: Request[] = [];
    await stubCourseEditorApi(
      (req) => {
        requests.push(req);
        return Response.json(
          { course: { ...SAMPLE_COURSE, id, academicYear } },
          { status: 201 },
        );
      },
      { course: { ...SAMPLE_COURSE, status: 'PUBLISHED' } },
    );
    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    const year = await screen.findByLabelText('العام الدراسي للنسخة الجديدة');
    expect(within(year).queryByText('2026/2027')).toBeNull();
    fireEvent.change(year, { target: { value: academicYear } });
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء نسخة كمسودة' }));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith('/teacher/courses/' + id),
    );
    expect(requests).toHaveLength(1);
    expect(new URL(requests[0]!.url).pathname).toBe(
      '/teacher/courses/' + COURSE_ID + '/clone',
    );
    expect(requests[0]!.method).toBe('POST');
    expect(await requests[0]!.json()).toEqual({ academicYear });
  });

  it('reopens an owned Course draft and saves edits across title, description, offering, and Academic Year', async () => {
    const updatedCourse: TeacherCourse = {
      ...SAMPLE_COURSE,
      title: 'فيزياء الثالث الثانوي — النسخة المعدلة',
      description: 'وصف محدّث للوحدة الأولى.',
      academicYear: '2027/2028',
      subjectOfferingId: PHYSICS_MATH_OFFERING.id,
      subjectOffering: PHYSICS_MATH_OFFERING,
      updatedAt: '2026-12-13T19:00:00.000Z',
    };

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING, PHYSICS_MATH_OFFERING],
        sections: [],
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    mockUpdateTeacherCourseDraft.mockResolvedValueOnce({
      ok: true,
      data: { course: updatedCourse },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const titleInput = (await screen.findByLabelText(
      copy.titleLabel,
    )) as HTMLInputElement;
    expect(titleInput.value).toBe(SAMPLE_COURSE.title);
    expect(
      screen.getByRole('link', { name: copy.editor.backToDashboardCta }),
    ).toHaveAttribute('href', '/teacher');

    fireEvent.change(screen.getByLabelText(copy.offeringLabel), {
      target: { value: PHYSICS_MATH_OFFERING.id },
    });
    fireEvent.change(screen.getByLabelText(copy.academicYearLabel), {
      target: { value: '2027/2028' },
    });
    fireEvent.change(titleInput, {
      target: { value: 'فيزياء الثالث الثانوي — النسخة المعدلة' },
    });
    fireEvent.change(screen.getByLabelText(copy.descriptionLabel), {
      target: { value: 'وصف محدّث للوحدة الأولى.' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: copy.editor.saveChangesCta }),
    );

    await waitFor(() => {
      expect(mockUpdateTeacherCourseDraft).toHaveBeenCalledWith(COURSE_ID, {
        subjectOfferingId: PHYSICS_MATH_OFFERING.id,
        academicYear: '2027/2028',
        title: 'فيزياء الثالث الثانوي — النسخة المعدلة',
        description: 'وصف محدّث للوحدة الأولى.',
      });
    });

    expect(
      await screen.findByText(copy.notices.updatedSuccess),
    ).toBeInTheDocument();
    const summarySection = screen.getByRole('region', {
      name: copy.editor.summaryHeading,
    });
    expect(within(summarySection).getByText('علمي رياضة')).toBeInTheDocument();
    expect(within(summarySection).getByText('2027/2028')).toBeInTheDocument();
  });

  it('preserves the current Subject Offering in the selector when its permission was later revoked', async () => {
    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [],
        sections: [],
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    mockUpdateTeacherCourseDraft.mockResolvedValueOnce({
      ok: true,
      data: {
        course: {
          ...SAMPLE_COURSE,
          title: 'عنوان محدث بعد سحب الصلاحية',
        },
      },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(
      await screen.findByText(copy.editor.revokedOfferingNotice),
    ).toBeInTheDocument();

    const offeringSelect = screen.getByLabelText(
      copy.offeringLabel,
    ) as HTMLSelectElement;
    expect(offeringSelect.value).toBe(PHYSICS_SCIENCE_OFFERING.id);

    fireEvent.change(screen.getByLabelText(copy.titleLabel), {
      target: { value: 'عنوان محدث بعد سحب الصلاحية' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: copy.editor.saveChangesCta }),
    );

    await waitFor(() => {
      expect(mockUpdateTeacherCourseDraft).toHaveBeenCalledWith(COURSE_ID, {
        subjectOfferingId: PHYSICS_SCIENCE_OFFERING.id,
        academicYear: '2026/2027',
        title: 'عنوان محدث بعد سحب الصلاحية',
        description: 'شرح الفصل الأول بالتفصيل.',
      });
    });
    expect(
      await screen.findByText(copy.notices.updatedSuccess),
    ).toBeInTheDocument();
  });

  it('redirects anonymous and unapproved callers away from the Course editor', async () => {
    mockFetchCurrentSession.mockResolvedValueOnce({ state: 'unauthenticated' });
    mockFetchTeacherCourse.mockResolvedValueOnce({ state: 'unauthenticated' });

    const { unmount } = render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/');
    });
    unmount();

    mockReplace.mockClear();
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        ...APPROVED_TEACHER,
        teacherApplicationStatus: 'SUBMITTED',
      },
    });
    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'approval_required',
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/teacher/apply');
    });
  });

  it('renders a safe not-found view without leaking Course details when another Teacher or invalid ID is requested', async () => {
    mockFetchTeacherCourse.mockResolvedValueOnce({ state: 'not_found' });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(
      await screen.findByText(copy.editor.notFoundTitle),
    ).toBeInTheDocument();
    expect(screen.getByText(copy.editor.notFoundBody)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: copy.editor.backToDashboardCta }),
    ).toHaveAttribute('href', '/teacher');
    expect(screen.queryByLabelText(copy.titleLabel)).not.toBeInTheDocument();
  });

  it('locks editing with a clear notice when the Course is no longer in DRAFT status and retries transient load failures', async () => {
    mockFetchTeacherCourse
      .mockResolvedValueOnce({ state: 'error' })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          course: { ...SAMPLE_COURSE, status: 'IN_REVIEW' },
          permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
          sections: SAMPLE_SECTIONS,
          packages: [],
          minLecturePricePiasters: 1000,
          approvedCoursesCount: 0,
        },
      });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      copy.editor.loadError,
    );
    fireEvent.click(
      screen.getByRole('button', { name: messages.workspace.retryCta }),
    );

    expect(
      await screen.findByText(copy.editor.nonDraftReadOnlyNotice),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(copy.titleLabel)).toBeDisabled();
    expect(
      screen.getByRole('button', { name: copy.editor.saveChangesCta }),
    ).toBeDisabled();
    expect(screen.getByText(copy.outline.readOnlyNotice)).toBeInTheDocument();
    expect(screen.getByText('الوحدة الأولى: الكهربية')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: copy.outline.addSectionCta }),
    ).not.toBeInTheDocument();
  });

  it('renders saved ordered Sections and Lectures on reopen and allows adding, editing, and reordering them', async () => {
    const newSection: CourseSection = {
      id: '80000000-0000-4000-8000-000000000003',
      courseId: COURSE_ID,
      title: 'الوحدة الثالثة: الحث الكهرومغناطيسي',
      sortOrder: 3,
      lectures: [],
      createdAt: '2026-12-14T10:20:00.000Z',
      updatedAt: '2026-12-14T10:20:00.000Z',
    };
    const withThirdSection = [...SAMPLE_SECTIONS, newSection];
    const reorderedSections: CourseSection[] = [
      { ...SAMPLE_SECTIONS[1]!, sortOrder: 1 },
      { ...SAMPLE_SECTIONS[0]!, sortOrder: 2 },
      { ...newSection, sortOrder: 3 },
    ];
    const renamedSectionList: CourseSection[] = [
      reorderedSections[0]!,
      { ...reorderedSections[1]!, title: 'الوحدة الأولى: التيار وقانون أوم' },
      reorderedSections[2]!,
    ];
    const reorderedLecturesList: CourseSection[] = [
      renamedSectionList[0]!,
      {
        ...renamedSectionList[1]!,
        lectures: [
          { ...SAMPLE_PAID_LECTURE, sortOrder: 1 },
          { ...SAMPLE_FREE_LECTURE, sortOrder: 2 },
        ],
      },
      renamedSectionList[2]!,
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: SAMPLE_SECTIONS,
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    mockCreateCourseSection.mockResolvedValueOnce({
      ok: true,
      data: { section: newSection, sections: withThirdSection },
    });
    mockReorderCourseSections.mockResolvedValueOnce({
      ok: true,
      data: { sections: reorderedSections },
    });
    mockUpdateCourseSection.mockResolvedValueOnce({
      ok: true,
      data: {
        section: renamedSectionList[1]!,
        sections: renamedSectionList,
      },
    });
    mockReorderSectionLectures.mockResolvedValueOnce({
      ok: true,
      data: { sections: reorderedLecturesList },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });
    expect(
      within(outlineSection).getByText('الوحدة الأولى: الكهربية'),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText('مقدمة التيار الكهربي'),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText(copy.outline.freePreviewBadge),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText(`25 ${copy.outline.currencyUnit}`),
    ).toBeInTheDocument();

    // Add Section 3
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.sectionTitleLabel),
      { target: { value: 'الوحدة الثالثة: الحث الكهرومغناطيسي' } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.addSectionCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateCourseSection).toHaveBeenCalledWith(COURSE_ID, {
        title: 'الوحدة الثالثة: الحث الكهرومغناطيسي',
      });
    });
    expect(
      await within(outlineSection).findByText(
        'الوحدة الثالثة: الحث الكهرومغناطيسي',
      ),
    ).toBeInTheDocument();

    // Move Section 2 up to position 1
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.moveSectionUpLabel}: الوحدة الثانية: المغناطيسية`,
      }),
    );
    await waitFor(() => {
      expect(mockReorderCourseSections).toHaveBeenCalledWith(COURSE_ID, {
        sectionIds: [SECTION_2_ID, SECTION_1_ID, newSection.id],
      });
    });

    // Edit Section 1 title
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.editSectionCta}: الوحدة الأولى: الكهربية`,
      }),
    );
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.editSectionTitleLabel),
      { target: { value: 'الوحدة الأولى: التيار وقانون أوم' } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.saveSectionCta,
      }),
    );
    await waitFor(() => {
      expect(mockUpdateCourseSection).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        { title: 'الوحدة الأولى: التيار وقانون أوم' },
      );
    });
    expect(
      await within(outlineSection).findByText(
        'الوحدة الأولى: التيار وقانون أوم',
      ),
    ).toBeInTheDocument();

    // Move paid Lecture up within Section 1
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.moveLectureUpLabel}: قانون أوم للدائرة المغلقة`,
      }),
    );
    await waitFor(() => {
      expect(mockReorderSectionLectures).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        { lectureIds: [LECTURE_2_ID, LECTURE_1_ID] },
      );
    });

    const section1List = within(outlineSection).getByRole('list', {
      name: 'الوحدة الأولى: التيار وقانون أوم',
    });
    const renderedLectures = within(section1List)
      .getAllByRole('listitem')
      .map((item) => item.getAttribute('data-lecture-id'));
    expect(renderedLectures).toEqual([LECTURE_2_ID, LECTURE_1_ID]);
  });

  it('adds Free Preview and paid Lectures, edits Lecture pricing, and reports invalid client/server prices without losing the saved outline', async () => {
    const newFreeLecture = {
      id: '90000000-0000-4000-8000-000000000003',
      sectionId: SECTION_2_ID,
      title: 'مقدمة الفيض المغناطيسي',
      isFree: true,
      pricePiasters: null,
      sortOrder: 1,
      isPublished: true,
      unpublishedAt: null,
      unpublishReason: null,
      items: [] as CourseLectureItem[],
      createdAt: '2026-12-14T10:30:00.000Z',
      updatedAt: '2026-12-14T10:30:00.000Z',
    };
    const afterFreeAdded: CourseSection[] = [
      SAMPLE_SECTIONS[0]!,
      { ...SAMPLE_SECTIONS[1]!, lectures: [newFreeLecture] },
    ];
    const promotedPaidLecture = {
      ...newFreeLecture,
      isFree: false,
      pricePiasters: 3000,
    };
    const afterPromotedPaid: CourseSection[] = [
      SAMPLE_SECTIONS[0]!,
      { ...SAMPLE_SECTIONS[1]!, lectures: [promotedPaidLecture] },
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: SAMPLE_SECTIONS,
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    mockCreateSectionLecture
      .mockResolvedValueOnce({
        ok: true,
        data: { lecture: newFreeLecture, sections: afterFreeAdded },
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        code: 'LECTURE_PRICE_BELOW_MINIMUM',
        minPricePiasters: 1000,
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        code: 'LECTURE_PRICE_BELOW_MINIMUM',
        minPricePiasters: 2500,
        message: 'الحد الأدنى لسعر المحاضرة المدفوعة هو 25 ج.م (2500 قرش).',
      });
    mockUpdateSectionLecture.mockResolvedValueOnce({
      ok: true,
      data: { lecture: promotedPaidLecture, sections: afterPromotedPaid },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });
    const section2Item = outlineSection.querySelector(
      `[data-section-id="${SECTION_2_ID}"]`,
    ) as HTMLElement;
    expect(section2Item).not.toBeNull();

    // Open Add Lecture form in Section 2 and create an explicit Free Preview
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.addLectureCta,
      }),
    );
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.lectureTitleLabel),
      { target: { value: 'مقدمة الفيض المغناطيسي' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('radio', {
        name: copy.outline.freePreviewOption,
      }),
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveNewLectureCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateSectionLecture).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_2_ID,
        {
          title: 'مقدمة الفيض المغناطيسي',
          isFree: true,
          pricePiasters: null,
        },
      );
    });
    expect(
      await within(section2Item).findByText('مقدمة الفيض المغناطيسي'),
    ).toBeInTheDocument();

    // Edit that Free Preview -> Paid (30 EGP = 3000 piasters)
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.editLectureCta}: مقدمة الفيض المغناطيسي`,
      }),
    );
    fireEvent.click(
      within(section2Item).getByRole('radio', {
        name: copy.outline.paidLectureOption,
      }),
    );
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.priceEgpLabel),
      { target: { value: '30' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveLectureChangesCta,
      }),
    );

    await waitFor(() => {
      expect(mockUpdateSectionLecture).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_2_ID,
        newFreeLecture.id,
        {
          title: 'مقدمة الفيض المغناطيسي',
          isFree: false,
          pricePiasters: 3000,
        },
      );
    });
    expect(
      await within(section2Item).findByText(`30 ${copy.outline.currencyUnit}`),
    ).toBeInTheDocument();

    // Now attempt invalid prices in Add Lecture form: client sub-piaster, below min, and server-raised min (2500)
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.addLectureCta,
      }),
    );
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.lectureTitleLabel),
      { target: { value: 'محاضرة بسعر غير صالح' } },
    );

    // Client sub-piaster error
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.priceEgpLabel),
      { target: { value: '12.345' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveNewLectureCta,
      }),
    );
    expect(await within(section2Item).findByRole('alert')).toHaveTextContent(
      copy.outline.errors.priceSubPiaster,
    );

    // A positive price below the displayed minimum still reaches the server in case the minimum has fallen.
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.priceEgpLabel),
      { target: { value: '5' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveNewLectureCta,
      }),
    );
    expect(await within(section2Item).findByRole('alert')).toHaveTextContent(
      copy.outline.errors.priceBelowMinimumPrefix,
    );

    // The server now reports a higher minimum of 2500 piasters (25 EGP).
    fireEvent.change(
      within(section2Item).getByLabelText(copy.outline.priceEgpLabel),
      { target: { value: '15' } },
    );
    fireEvent.click(
      within(section2Item).getByRole('button', {
        name: copy.outline.saveNewLectureCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateSectionLecture).toHaveBeenCalledTimes(3);
    });
    expect(await within(section2Item).findByRole('alert')).toHaveTextContent(
      '25',
    );

    // Saved outline remains completely intact after all invalid price attempts
    expect(
      within(outlineSection).getByText('الوحدة الأولى: الكهربية'),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText('قانون أوم للدائرة المغلقة'),
    ).toBeInTheDocument();
    expect(
      within(section2Item).getByText('مقدمة الفيض المغناطيسي'),
    ).toBeInTheDocument();
    expect(
      within(section2Item).getByText(`30 ${copy.outline.currencyUnit}`),
    ).toBeInTheDocument();
  });

  it('allows renaming a grandfathered paid Lecture below a raised platform minimum without forcing a price change', async () => {
    const grandfatheredLecture = {
      ...SAMPLE_PAID_LECTURE,
      pricePiasters: 1500,
    };
    const renamedLecture = {
      ...grandfatheredLecture,
      title: 'قانون أوم — نسخة منقحة',
    };
    const initialSections: CourseSection[] = [
      { ...SAMPLE_SECTIONS[0]!, lectures: [grandfatheredLecture] },
    ];
    const updatedSections: CourseSection[] = [
      { ...SAMPLE_SECTIONS[0]!, lectures: [renamedLecture] },
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: initialSections,
        packages: [],
        minLecturePricePiasters: 2500,
        approvedCoursesCount: 0,
      },
    });
    mockUpdateSectionLecture.mockResolvedValueOnce({
      ok: true,
      data: { lecture: renamedLecture, sections: updatedSections },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.editLectureCta}: ${grandfatheredLecture.title}`,
      }),
    );
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.lectureTitleLabel),
      { target: { value: 'قانون أوم — نسخة منقحة' } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.saveLectureChangesCta,
      }),
    );

    await waitFor(() => {
      expect(mockUpdateSectionLecture).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        grandfatheredLecture.id,
        { title: 'قانون أوم — نسخة منقحة' },
      );
    });
    expect(
      await within(outlineSection).findByText('قانون أوم — نسخة منقحة'),
    ).toBeInTheDocument();
  });

  it('uploads a Video directly to Bunny Stream via TUS from the Lecture editor and transitions UPLOADING -> PROCESSING', async () => {
    const uploadAuth: BunnyDirectUploadAuthorization = {
      provider: 'BUNNY_STREAM',
      protocol: 'TUS',
      endpoint: 'https://video.bunnycdn.com/tusupload',
      libraryId: '12345',
      videoId: 'bunny-guid-upload-1',
      authorizationSignature: 'sig-upload-1',
      authorizationExpire: 1797250000,
      expiresAt: '2026-12-14T11:00:00.000Z',
    };
    const itemUploading: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000010',
      lectureId: LECTURE_1_ID,
      type: 'VIDEO',
      title: 'الجزء الأول — شرح التيار',
      sortOrder: 1,
      video: {
        id: 'b0000000-0000-4000-8000-000000000010',
        status: 'UPLOADING',
        drmReady: false,
        encodeProgress: 0,
        durationSeconds: null,
        fileName: 'part-1.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: 1024,
        failureReason: null,
        uploadedAt: null,
        readyAt: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
      attachment: null,
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };
    const itemProcessing: CourseLectureItem = {
      ...itemUploading,
      video: {
        ...itemUploading.video!,
        status: 'PROCESSING',
        encodeProgress: 15,
        uploadedAt: '2026-12-14T10:01:00.000Z',
      },
    };

    const makeSections = (items: CourseLectureItem[]): CourseSection[] => [
      {
        ...SAMPLE_SECTIONS[0]!,
        lectures: [{ ...SAMPLE_FREE_LECTURE, items }],
      },
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: makeSections([]),
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    mockCreateLectureVideoItem.mockResolvedValueOnce({
      ok: true,
      data: {
        item: itemUploading,
        upload: uploadAuth,
        sections: makeSections([itemUploading]),
      },
    });
    mockUploadVideoToBunnyTus.mockImplementationOnce(async (params) => {
      params.onProgress?.(60);
      params.onProgress?.(100);
      return { ok: true };
    });
    mockCompleteLectureVideoUpload.mockResolvedValueOnce({
      ok: true,
      data: {
        item: itemProcessing,
        sections: makeSections([itemProcessing]),
      },
    });

    let counts: LectureVideoViewCount[] = [];
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json(counts)));
    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.videos.toggleItemsCta}: ${SAMPLE_FREE_LECTURE.title}`,
      }),
    );

    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.viewCounts.heading}: ${SAMPLE_FREE_LECTURE.title}`,
      }),
    );
    expect(
      await screen.findByText(copy.outline.viewCounts.empty),
    ).toBeVisible();
    counts = [
      { id: itemUploading.id, title: itemUploading.title, viewCount: 0 },
    ];

    const videoFile = new File([new Uint8Array(1024)], 'part-1.mp4', {
      type: 'video/mp4',
    });
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.videos.titleLabel),
      { target: { value: 'الجزء الأول — شرح التيار' } },
    );
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.videos.fileLabel),
      { target: { files: [videoFile] } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.videos.uploadCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateLectureVideoItem).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        expect.objectContaining({
          title: 'الجزء الأول — شرح التيار',
          fileName: 'part-1.mp4',
          mimeType: 'video/mp4',
          fileSizeBytes: 1024,
        }),
      );
    });

    await waitFor(() => {
      expect(mockUploadVideoToBunnyTus).toHaveBeenCalledWith(
        expect.objectContaining({
          file: videoFile,
          title: 'الجزء الأول — شرح التيار',
          authorization: uploadAuth,
        }),
      );
    });

    await waitFor(() => {
      expect(mockCompleteLectureVideoUpload).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        itemUploading.id,
      );
    });

    expect(
      await within(outlineSection).findByText(
        copy.outline.videos.notices.uploadedToProcessing,
      ),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText(copy.outline.videos.statuses.PROCESSING),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('row', { name: 'الجزء الأول — شرح التيار 0' }),
    ).toBeVisible();
  });

  it('reflects UPLOADING, PROCESSING, READY, and FAILED, recovers failed uploads without duplicates, reorders Video items, and opens ready DRM playback', async () => {
    const uploadingItem: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000021',
      lectureId: LECTURE_1_ID,
      type: 'VIDEO',
      title: 'فيديو قيد الرفع',
      sortOrder: 1,
      video: {
        id: 'b0000000-0000-4000-8000-000000000021',
        status: 'UPLOADING',
        drmReady: false,
        encodeProgress: 0,
        durationSeconds: null,
        fileName: 'u.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: 512,
        failureReason: null,
        uploadedAt: null,
        readyAt: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
      attachment: null,
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };
    const processingItem: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000022',
      lectureId: LECTURE_1_ID,
      type: 'VIDEO',
      title: 'فيديو قيد المعالجة',
      sortOrder: 2,
      video: {
        id: 'b0000000-0000-4000-8000-000000000022',
        status: 'PROCESSING',
        drmReady: false,
        encodeProgress: 70,
        durationSeconds: null,
        fileName: 'p.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: 512,
        failureReason: null,
        uploadedAt: '2026-12-14T10:01:00.000Z',
        readyAt: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:01:00.000Z',
      },
      attachment: null,
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:01:00.000Z',
    };
    const readyItem: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000023',
      lectureId: LECTURE_1_ID,
      type: 'VIDEO',
      title: 'فيديو جاهز للتشغيل',
      sortOrder: 3,
      video: {
        id: 'b0000000-0000-4000-8000-000000000023',
        status: 'READY',
        drmReady: true,
        encodeProgress: 100,
        durationSeconds: 325,
        fileName: 'ready.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: 2048,
        failureReason: null,
        uploadedAt: '2026-12-14T10:01:00.000Z',
        readyAt: '2026-12-14T10:03:00.000Z',
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:03:00.000Z',
      },
      attachment: null,
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:03:00.000Z',
    };
    const failedItem: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000024',
      lectureId: LECTURE_1_ID,
      type: 'VIDEO',
      title: 'فيديو فشل رفعه',
      sortOrder: 4,
      video: {
        id: 'b0000000-0000-4000-8000-000000000024',
        status: 'FAILED',
        drmReady: false,
        encodeProgress: 0,
        durationSeconds: null,
        fileName: 'failed.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: 512,
        failureReason: 'انقطع الاتصال أثناء الرفع',
        uploadedAt: null,
        readyAt: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:02:00.000Z',
      },
      attachment: null,
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:02:00.000Z',
    };

    const initialItems = [uploadingItem, processingItem, readyItem, failedItem];
    const makeSections = (items: CourseLectureItem[]): CourseSection[] => [
      {
        ...SAMPLE_SECTIONS[0]!,
        lectures: [{ ...SAMPLE_FREE_LECTURE, items }],
      },
    ];

    const retriedUploadingItem: CourseLectureItem = {
      ...failedItem,
      video: {
        ...failedItem.video!,
        status: 'UPLOADING',
        failureReason: null,
        fileName: 'recovered.mp4',
      },
    };
    const recoveredProcessingItem: CourseLectureItem = {
      ...retriedUploadingItem,
      video: {
        ...retriedUploadingItem.video!,
        status: 'PROCESSING',
        uploadedAt: '2026-12-14T10:06:00.000Z',
      },
    };
    const afterRetryItems = [
      uploadingItem,
      processingItem,
      readyItem,
      recoveredProcessingItem,
    ];
    const reorderedItems = [
      processingItem,
      uploadingItem,
      readyItem,
      recoveredProcessingItem,
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: makeSections(initialItems),
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    mockAuthorizeTeacherVideoPlayback.mockResolvedValueOnce({
      ok: true,
      data: {
        itemId: readyItem.id,
        videoId: readyItem.video!.id,
        provider: 'BUNNY_STREAM',
        embedUrl:
          'https://iframe.mediadelivery.net/embed/12345/bunny-ready?token=tok&expires=1797250000',
        expiresAt: '2026-12-14T10:10:00.000Z',
        drmEnabled: true,
        durationSeconds: 325,
      },
    });
    mockRetryLectureVideoUpload.mockResolvedValueOnce({
      ok: true,
      data: {
        item: retriedUploadingItem,
        upload: {
          provider: 'BUNNY_STREAM',
          protocol: 'TUS',
          endpoint: 'https://video.bunnycdn.com/tusupload',
          libraryId: '12345',
          videoId: 'bunny-retry-1',
          authorizationSignature: 'sig-retry-1',
          authorizationExpire: 1797250000,
          expiresAt: '2026-12-14T11:00:00.000Z',
        },
        sections: makeSections([
          uploadingItem,
          processingItem,
          readyItem,
          retriedUploadingItem,
        ]),
      },
    });
    mockUploadVideoToBunnyTus.mockResolvedValueOnce({ ok: true });
    mockCompleteLectureVideoUpload.mockResolvedValueOnce({
      ok: true,
      data: {
        item: recoveredProcessingItem,
        sections: makeSections(afterRetryItems),
      },
    });
    mockReorderLectureItems.mockResolvedValueOnce({
      ok: true,
      data: {
        sections: makeSections(reorderedItems),
      },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });

    // All 4 statuses rendered immediately when lecture has items
    expect(
      within(outlineSection).getByText(copy.outline.videos.statuses.UPLOADING),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText(copy.outline.videos.statuses.PROCESSING),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText(copy.outline.videos.statuses.READY),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText(copy.outline.videos.statuses.FAILED),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByText('انقطع الاتصال أثناء الرفع'),
    ).toBeInTheDocument();

    // Preview disabled for unready items, enabled for READY + DRM
    expect(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.videos.previewCta}: ${uploadingItem.title}`,
      }),
    ).toBeDisabled();
    expect(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.videos.previewCta}: ${processingItem.title}`,
      }),
    ).toBeDisabled();
    const readyPreviewBtn = within(outlineSection).getByRole('button', {
      name: `${copy.outline.videos.previewCta}: ${readyItem.title}`,
    });
    expect(readyPreviewBtn).toBeEnabled();

    fireEvent.click(readyPreviewBtn);
    await waitFor(() => {
      expect(mockAuthorizeTeacherVideoPlayback).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        readyItem.id,
      );
    });
    const iframe = await within(outlineSection).findByTitle(readyItem.title);
    expect(iframe).toHaveAttribute(
      'src',
      'https://iframe.mediadelivery.net/embed/12345/bunny-ready?token=tok&expires=1797250000',
    );

    // Recover failed upload on the same item without duplicates
    const retryFile = new File([new Uint8Array(768)], 'recovered.mp4', {
      type: 'video/mp4',
    });
    fireEvent.change(
      within(outlineSection).getByLabelText(
        `${copy.outline.videos.retryUploadCta}: ${failedItem.title}`,
      ),
      { target: { files: [retryFile] } },
    );

    await waitFor(() => {
      expect(mockRetryLectureVideoUpload).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        failedItem.id,
        expect.objectContaining({
          fileName: 'recovered.mp4',
          mimeType: 'video/mp4',
          fileSizeBytes: 768,
        }),
      );
    });
    await waitFor(() => {
      expect(mockCompleteLectureVideoUpload).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        failedItem.id,
      );
    });
    expect(
      outlineSection.querySelectorAll('[data-lecture-item-id]'),
    ).toHaveLength(4);

    // Reorder Video items (move second item up)
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.videos.moveItemUpLabel}: ${processingItem.title}`,
      }),
    );
    await waitFor(() => {
      expect(mockReorderLectureItems).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        {
          itemIds: [
            processingItem.id,
            uploadingItem.id,
            readyItem.id,
            failedItem.id,
          ],
        },
      );
    });

    // Manual sync on processingItem transitions it to READY
    const syncedReadyItem: CourseLectureItem = {
      ...processingItem,
      video: {
        ...processingItem.video!,
        status: 'READY',
        drmReady: true,
        encodeProgress: 100,
        durationSeconds: 180,
      },
    };
    mockSyncLectureVideoStatus.mockResolvedValueOnce({
      ok: true,
      data: {
        item: syncedReadyItem,
        sections: makeSections([
          syncedReadyItem,
          uploadingItem,
          readyItem,
          recoveredProcessingItem,
        ]),
      },
    });
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.videos.refreshStatusCta}: ${processingItem.title}`,
      }),
    );
    await waitFor(() => {
      expect(mockSyncLectureVideoStatus).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        processingItem.id,
      );
    });
    expect(
      await within(outlineSection).findByText(
        copy.outline.videos.notices.statusSynced,
      ),
    ).toBeInTheDocument();
  });

  it('infers MIME type for extension-only MKV files, preserves clientUploadId across transient create retries, and keeps active uploads running if the Lecture panel is collapsed', async () => {
    const uploadAuth: BunnyDirectUploadAuthorization = {
      provider: 'BUNNY_STREAM',
      protocol: 'TUS',
      endpoint: 'https://video.bunnycdn.com/tusupload',
      libraryId: '12345',
      videoId: 'bunny-mkv-1',
      authorizationSignature: 'sig-mkv-1',
      authorizationExpire: 1797250000,
      expiresAt: '2026-12-14T11:00:00.000Z',
    };
    const itemUploading: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000099',
      lectureId: LECTURE_1_ID,
      type: 'VIDEO',
      title: 'شرح بصيغة MKV',
      sortOrder: 1,
      video: {
        id: 'b0000000-0000-4000-8000-000000000099',
        status: 'UPLOADING',
        drmReady: false,
        encodeProgress: 0,
        durationSeconds: null,
        fileName: 'lecture-video.mkv',
        mimeType: 'video/x-matroska',
        fileSizeBytes: 512,
        failureReason: null,
        uploadedAt: null,
        readyAt: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
      attachment: null,
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };
    const itemProcessing: CourseLectureItem = {
      ...itemUploading,
      video: {
        ...itemUploading.video!,
        status: 'PROCESSING',
        encodeProgress: 10,
      },
    };
    const makeSections = (items: CourseLectureItem[]): CourseSection[] => [
      {
        ...SAMPLE_SECTIONS[0]!,
        lectures: [{ ...SAMPLE_FREE_LECTURE, items }],
      },
    ];

    let resolveTusUpload!: (result: BunnyTusUploadResult) => void;
    const deferredTusUpload = new Promise<BunnyTusUploadResult>((resolve) => {
      resolveTusUpload = resolve;
    });

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: makeSections([]),
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    mockCreateLectureVideoItem
      .mockResolvedValueOnce({ ok: false, status: 0 })
      .mockResolvedValueOnce({
        ok: true,
        data: {
          item: itemUploading,
          upload: uploadAuth,
          sections: makeSections([itemUploading]),
        },
      });
    mockUploadVideoToBunnyTus.mockImplementationOnce((params) => {
      expect(params.signal?.aborted).toBe(false);
      return deferredTusUpload;
    });
    mockCompleteLectureVideoUpload.mockResolvedValueOnce({
      ok: true,
      data: {
        item: itemProcessing,
        sections: makeSections([itemProcessing]),
      },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.videos.toggleItemsCta}: ${SAMPLE_FREE_LECTURE.title}`,
      }),
    );

    const mkvFile = new File([new Uint8Array(512)], 'lecture-video.mkv', {
      type: '',
    });
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.videos.titleLabel),
      { target: { value: 'شرح بصيغة MKV' } },
    );
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.videos.fileLabel),
      { target: { files: [mkvFile] } },
    );

    // First create attempt fails with network error; second reuses exact same clientUploadId
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.videos.uploadCta,
      }),
    );
    expect(await within(outlineSection).findByRole('alert')).toHaveTextContent(
      copy.outline.videos.errors.networkError,
    );

    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.videos.uploadCta,
      }),
    );
    await waitFor(() => {
      expect(mockCreateLectureVideoItem).toHaveBeenCalledTimes(2);
    });
    const firstId = (
      mockCreateLectureVideoItem.mock.calls[0]?.[3] as {
        clientUploadId?: string;
      }
    )?.clientUploadId;
    const secondId = (
      mockCreateLectureVideoItem.mock.calls[1]?.[3] as {
        clientUploadId?: string;
      }
    )?.clientUploadId;
    expect(firstId).toBeTruthy();
    expect(secondId).toBe(firstId);
    expect(mockCreateLectureVideoItem.mock.calls[1]?.[3]).toMatchObject({
      mimeType: 'video/x-matroska',
    });

    await waitFor(() => {
      expect(mockUploadVideoToBunnyTus).toHaveBeenCalledTimes(1);
    });

    // Collapse the Lecture items toggle while TUS upload is in flight -> signal must remain un-aborted
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.videos.toggleItemsCta}: ${SAMPLE_FREE_LECTURE.title}`,
      }),
    );
    const tusSignal = mockUploadVideoToBunnyTus.mock.calls[0]?.[0].signal;
    expect(tusSignal?.aborted).toBe(false);

    // Complete upload while collapsed and confirm completion fires cleanly
    resolveTusUpload({ ok: true });
    await waitFor(() => {
      expect(mockCompleteLectureVideoUpload).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        itemUploading.id,
      );
    });
  });

  // jsdom lacks Blob.arrayBuffer and SubtleCrypto. Exercise the real digest with Node's Web APIs.
  const attemptId = '10000000-0000-4000-8000-000000000001';
  const retryAttemptId = '10000000-0000-4000-8000-000000000002';
  afterEach(() => vi.unstubAllGlobals());

  it('validates PDF selection client-side, uploads a PDF Attachment directly to Bunny Storage, and opens it via signed access link', async () => {
    const uploadAuth: BunnyStorageDirectUploadAuthorization = {
      provider: 'BUNNY_STORAGE',
      method: 'PUT',
      uploadUrl:
        'https://de-s3.storage.bunnycdn.com/ma3afer-zone/courses/1/lectures/2/attachments/ohm.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256',
      headers: {
        'Content-Type': 'application/pdf',
      },
      maxSizeBytes: 52_428_800,
      expiresAt: '2026-12-14T10:15:00.000Z',
    };
    const itemUploading: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000110',
      lectureId: LECTURE_1_ID,
      type: 'ATTACHMENT',
      title: 'ملزمة قانون أوم',
      sortOrder: 1,
      video: null,
      attachment: {
        id: 'c0000000-0000-4000-8000-000000000110',
        status: 'UPLOADING',
        fileName: 'ohm-law.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 2048,
        failureCode: null,
        uploadedAt: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };
    const itemReady: CourseLectureItem = {
      ...itemUploading,
      attachment: {
        ...itemUploading.attachment!,
        status: 'READY',
        uploadedAt: '2026-12-14T10:01:00.000Z',
      },
    };
    const makeSections = (items: CourseLectureItem[]): CourseSection[] => [
      {
        ...SAMPLE_SECTIONS[0]!,
        lectures: [{ ...SAMPLE_FREE_LECTURE, items }],
      },
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: makeSections([]),
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    vi.stubGlobal('crypto', webcrypto);
    vi.stubGlobal('File', TestFile);
    mockCreateLectureAttachmentItem.mockResolvedValueOnce({
      ok: true,
      data: {
        item: itemUploading,
        attemptId,
        upload: uploadAuth,
        sections: makeSections([itemUploading]),
      },
    });
    mockUploadPdfToBunnyStorage.mockImplementationOnce(async (params) => {
      params.onProgress?.(0);
      params.onProgress?.(100);
      return { ok: true };
    });
    mockCompleteLectureAttachmentUpload.mockResolvedValueOnce({
      ok: true,
      data: {
        item: itemReady,
        sections: makeSections([itemReady]),
      },
    });
    mockAuthorizeTeacherAttachmentAccess.mockResolvedValueOnce({
      ok: true,
      data: {
        itemId: itemReady.id,
        attachmentId: itemReady.attachment!.id,
        provider: 'BUNNY_STORAGE',
        url: 'https://cdn.mo3afer.com/courses/1/lectures/2/attachments/ohm.pdf?token=HS256-xyz&expires=1797250000',
        expiresAt: '2026-12-14T10:05:00.000Z',
        fileName: 'ohm-law.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 2048,
      },
    });

    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    try {
      render(
        <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
      );

      const outlineSection = await screen.findByRole('region', {
        name: copy.outline.heading,
      });
      fireEvent.click(
        within(outlineSection).getByRole('button', {
          name: `${copy.outline.videos.toggleItemsCta}: ${SAMPLE_FREE_LECTURE.title}`,
        }),
      );

      const titleInput = within(outlineSection).getByLabelText(
        copy.outline.attachments.titleLabel,
      );
      const fileInput = within(outlineSection).getByLabelText(
        copy.outline.attachments.fileLabel,
      );
      const uploadButton = within(outlineSection).getByRole('button', {
        name: copy.outline.attachments.uploadCta,
      });

      const pngFile = new File([new Uint8Array(64)], 'image.png', {
        type: 'image/png',
      });
      fireEvent.change(titleInput, { target: { value: 'ملزمة قانون أوم' } });
      fireEvent.change(fileInput, { target: { files: [pngFile] } });
      fireEvent.click(uploadButton);
      expect(
        await within(outlineSection).findByRole('alert'),
      ).toHaveTextContent(copy.outline.attachments.errors.unsupportedMimeType);
      expect(fileInput).toHaveAttribute('aria-invalid', 'true');
      expect(fileInput).toHaveAccessibleDescription(
        copy.outline.attachments.errors.unsupportedMimeType,
      );
      expect(mockCreateLectureAttachmentItem).not.toHaveBeenCalled();

      const unreadable = new File(['missing'], 'missing.pdf', {
        type: 'application/pdf',
      });
      vi.spyOn(unreadable, 'arrayBuffer').mockRejectedValueOnce(
        new Error('Read failed'),
      );
      fireEvent.change(fileInput, { target: { files: [unreadable] } });
      fireEvent.click(uploadButton);
      expect(
        await within(outlineSection).findByText(
          copy.outline.attachments.errors.fileReadFailed,
        ),
      ).toBeInTheDocument();
      expect(mockCreateLectureAttachmentItem).not.toHaveBeenCalled();

      const pdfFile = new File([new Uint8Array(2048)], 'ohm-law.pdf', {
        type: 'application/pdf',
      });
      fireEvent.change(fileInput, { target: { files: [pdfFile] } });
      fireEvent.click(uploadButton);

      await waitFor(() => {
        expect(mockCreateLectureAttachmentItem).toHaveBeenCalledWith(
          COURSE_ID,
          SECTION_1_ID,
          LECTURE_1_ID,
          expect.objectContaining({
            title: 'ملزمة قانون أوم',
            fileName: 'ohm-law.pdf',
            mimeType: 'application/pdf',
            fileSizeBytes: 2048,
            checksumSha256: createHash('sha256')
              .update(Buffer.alloc(2048))
              .digest('base64'),
          }),
        );
      });
      await waitFor(() => {
        expect(mockUploadPdfToBunnyStorage).toHaveBeenCalledWith(
          expect.objectContaining({
            file: pdfFile,
            authorization: uploadAuth,
          }),
        );
      });
      await waitFor(() => {
        expect(mockCompleteLectureAttachmentUpload).toHaveBeenCalledWith(
          COURSE_ID,
          SECTION_1_ID,
          LECTURE_1_ID,
          itemUploading.id,
          { attemptId },
        );
      });

      expect(
        await within(outlineSection).findByText(
          copy.outline.attachments.notices.uploadedReady,
        ),
      ).toBeInTheDocument();

      const openButton = within(outlineSection).getByRole('button', {
        name: `${copy.outline.attachments.openCta}: ${itemReady.title}`,
      });
      expect(openButton).toBeEnabled();
      fireEvent.click(openButton);

      await waitFor(() => {
        expect(mockAuthorizeTeacherAttachmentAccess).toHaveBeenCalledWith(
          COURSE_ID,
          SECTION_1_ID,
          LECTURE_1_ID,
          itemReady.id,
        );
      });

      expect(openSpy).toHaveBeenCalledWith(
        'https://cdn.mo3afer.com/courses/1/lectures/2/attachments/ohm.pdf?token=HS256-xyz&expires=1797250000',
        '_blank',
        'noopener,noreferrer',
      );
      const signedLink = await within(outlineSection).findByRole('link', {
        name: `${copy.outline.attachments.openSignedLinkFallbackCta}: ohm-law.pdf`,
      });
      expect(signedLink).toHaveAttribute(
        'href',
        'https://cdn.mo3afer.com/courses/1/lectures/2/attachments/ohm.pdf?token=HS256-xyz&expires=1797250000',
      );
    } finally {
      openSpy.mockRestore();
    }
  });

  it('reports failed direct PDF upload, recovers on the same Lecture Item without duplicates, and reorders PDF alongside Video', async () => {
    const videoItem: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000201',
      lectureId: LECTURE_1_ID,
      type: 'VIDEO',
      title: 'شرح الفيديو',
      sortOrder: 1,
      video: {
        id: 'b0000000-0000-4000-8000-000000000201',
        status: 'READY',
        drmReady: true,
        encodeProgress: 100,
        durationSeconds: 300,
        fileName: 'lesson.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: 2048,
        failureReason: null,
        uploadedAt: '2026-12-14T10:00:00.000Z',
        readyAt: '2026-12-14T10:02:00.000Z',
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:02:00.000Z',
      },
      attachment: null,
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:02:00.000Z',
    };
    const uploadingPdfItem: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000202',
      lectureId: LECTURE_1_ID,
      type: 'ATTACHMENT',
      title: 'مذكرة الشرح',
      sortOrder: 2,
      video: null,
      attachment: {
        id: 'c0000000-0000-4000-8000-000000000202',
        status: 'UPLOADING',
        fileName: 'initial.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 1024,
        failureCode: null,
        uploadedAt: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };
    const failedPdfItem: CourseLectureItem = {
      ...uploadingPdfItem,
      attachment: {
        ...uploadingPdfItem.attachment!,
        status: 'FAILED',
        failureCode: 'ATTACHMENT_UPLOAD_FAILED',
      },
    };
    const retriedUploadingPdfItem: CourseLectureItem = {
      ...failedPdfItem,
      attachment: {
        ...failedPdfItem.attachment!,
        status: 'UPLOADING',
        fileName: 'recovered.pdf',
        fileSizeBytes: 1536,
        failureCode: null,
      },
    };
    const readyPdfItem: CourseLectureItem = {
      ...retriedUploadingPdfItem,
      attachment: {
        ...retriedUploadingPdfItem.attachment!,
        status: 'READY',
        uploadedAt: '2026-12-14T10:05:00.000Z',
      },
    };
    const reorderedItems: CourseLectureItem[] = [
      { ...readyPdfItem, sortOrder: 1 },
      { ...videoItem, sortOrder: 2 },
    ];
    const makeSections = (items: CourseLectureItem[]): CourseSection[] => [
      {
        ...SAMPLE_SECTIONS[0]!,
        lectures: [{ ...SAMPLE_FREE_LECTURE, items }],
      },
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: makeSections([videoItem]),
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 0,
      },
    });
    vi.stubGlobal('crypto', webcrypto);
    vi.stubGlobal('File', TestFile);
    mockCreateLectureAttachmentItem.mockResolvedValueOnce({
      ok: true,
      data: {
        item: uploadingPdfItem,
        attemptId,
        upload: {
          provider: 'BUNNY_STORAGE',
          method: 'PUT',
          uploadUrl: 'https://de-s3.storage.bunnycdn.com/zone/fail.pdf',
          headers: { 'Content-Type': 'application/pdf' },
          maxSizeBytes: 52_428_800,
          expiresAt: '2026-12-14T10:15:00.000Z',
        },
        sections: makeSections([videoItem, uploadingPdfItem]),
      },
    });
    mockUploadPdfToBunnyStorage
      .mockResolvedValueOnce({ ok: false, status: 500, reason: 'http_error' })
      .mockResolvedValueOnce({ ok: true });
    mockFailLectureAttachmentUpload.mockResolvedValueOnce({
      ok: true,
      data: {
        item: failedPdfItem,
        sections: makeSections([videoItem, failedPdfItem]),
      },
    });
    mockRetryLectureAttachmentUpload.mockResolvedValueOnce({
      ok: true,
      data: {
        item: retriedUploadingPdfItem,
        attemptId: retryAttemptId,
        upload: {
          provider: 'BUNNY_STORAGE',
          method: 'PUT',
          uploadUrl: 'https://de-s3.storage.bunnycdn.com/zone/retry.pdf',
          headers: { 'Content-Type': 'application/pdf' },
          maxSizeBytes: 52_428_800,
          expiresAt: '2026-12-14T10:20:00.000Z',
        },
        sections: makeSections([videoItem, retriedUploadingPdfItem]),
      },
    });
    mockCompleteLectureAttachmentUpload.mockResolvedValueOnce({
      ok: true,
      data: {
        item: readyPdfItem,
        sections: makeSections([videoItem, readyPdfItem]),
      },
    });
    mockReorderLectureItems.mockResolvedValueOnce({
      ok: true,
      data: {
        sections: makeSections(reorderedItems),
      },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });

    const initialPdf = new File([new Uint8Array(1024)], 'initial.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(
      within(outlineSection).getByLabelText(
        copy.outline.attachments.titleLabel,
      ),
      { target: { value: 'مذكرة الشرح' } },
    );
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.attachments.fileLabel),
      { target: { files: [initialPdf] } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.attachments.uploadCta,
      }),
    );

    await waitFor(() => {
      expect(mockFailLectureAttachmentUpload).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        uploadingPdfItem.id,
        { attemptId },
      );
    });
    expect(
      await within(outlineSection).findByText(
        copy.outline.attachments.statuses.FAILED,
      ),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.attachments.openCta}: ${failedPdfItem.title}`,
      }),
    ).toBeDisabled();

    const retryInput = within(outlineSection).getByLabelText(
      `${copy.outline.attachments.retryUploadCta}: ${failedPdfItem.title}`,
    );
    const row = retryInput.closest('li')!;
    expect(within(row).getByRole('alert')).toHaveTextContent(
      copy.outline.attachments.errors.directUploadFailed,
    );
    fireEvent.change(retryInput, {
      target: {
        files: [new File(['bad'], 'image.png', { type: 'image/png' })],
      },
    });
    expect(within(row).getByRole('alert')).toHaveTextContent(
      copy.outline.attachments.errors.unsupportedMimeType,
    );
    expect(mockRetryLectureAttachmentUpload).not.toHaveBeenCalled();

    const retryPdfFile = new File([new Uint8Array(1536)], 'recovered.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(
      within(outlineSection).getByLabelText(
        `${copy.outline.attachments.retryUploadCta}: ${failedPdfItem.title}`,
      ),
      { target: { files: [retryPdfFile] } },
    );

    await waitFor(() => {
      expect(mockRetryLectureAttachmentUpload).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        failedPdfItem.id,
        expect.objectContaining({
          fileName: 'recovered.pdf',
          mimeType: 'application/pdf',
          fileSizeBytes: 1536,
          checksumSha256: createHash('sha256')
            .update(Buffer.alloc(1536))
            .digest('base64'),
        }),
      );
    });
    await waitFor(() => {
      expect(mockCompleteLectureAttachmentUpload).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        failedPdfItem.id,
        { attemptId: retryAttemptId },
      );
    });
    expect(
      outlineSection.querySelectorAll('[data-lecture-item-id]'),
    ).toHaveLength(2);
    expect(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.attachments.openCta}: ${readyPdfItem.title}`,
      }),
    ).toBeEnabled();

    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.videos.moveItemUpLabel}: ${readyPdfItem.title}`,
      }),
    );

    await waitFor(() => {
      expect(mockReorderLectureItems).toHaveBeenCalledWith(
        COURSE_ID,
        SECTION_1_ID,
        LECTURE_1_ID,
        {
          itemIds: [readyPdfItem.id, videoItem.id],
        },
      );
    });

    const renderedOrder = Array.from(
      outlineSection.querySelectorAll('[data-lecture-item-id]'),
    ).map((el) => el.getAttribute('data-lecture-item-id'));
    expect(renderedOrder).toEqual([readyPdfItem.id, videoItem.id]);
  });

  it('refreshes the Course outline and transitions the Attachment row to FAILED when upload-complete rejects an invalid upload', async () => {
    const messages = getMessages('ar');
    const copy = messages.teacherCourses;

    const uploadingPdfItem: CourseLectureItem = {
      id: 'a0000000-0000-4000-8000-000000000030',
      lectureId: LECTURE_1_ID,
      type: 'ATTACHMENT',
      title: 'ملف غير صالح بعد التحقق',
      sortOrder: 1,
      video: null,
      attachment: {
        id: 'c0000000-0000-4000-8000-000000000030',
        status: 'UPLOADING',
        fileName: 'corrupt.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 1024,
        failureCode: null,
        uploadedAt: null,
        createdAt: '2026-12-14T10:00:00.000Z',
        updatedAt: '2026-12-14T10:00:00.000Z',
      },
      quiz: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };
    const failedPdfItem: CourseLectureItem = {
      ...uploadingPdfItem,
      attachment: {
        ...uploadingPdfItem.attachment!,
        status: 'FAILED',
        failureCode: 'ATTACHMENT_INVALID_UPLOADED_FILE',
      },
    };
    const makeSections = (items: CourseLectureItem[]): CourseSection[] => [
      {
        ...SAMPLE_SECTIONS[0]!,
        lectures: [{ ...SAMPLE_FREE_LECTURE, items }],
      },
    ];

    mockFetchTeacherCourse
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          course: SAMPLE_COURSE,
          permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
          sections: makeSections([]),
          packages: [],
          minLecturePricePiasters: 1000,
          approvedCoursesCount: 0,
        },
      })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          course: SAMPLE_COURSE,
          permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
          sections: makeSections([failedPdfItem]),
          packages: [],
          minLecturePricePiasters: 1000,
          approvedCoursesCount: 0,
        },
      });

    vi.stubGlobal('crypto', webcrypto);
    vi.stubGlobal('File', TestFile);
    mockCreateLectureAttachmentItem.mockResolvedValueOnce({
      ok: true,
      data: {
        item: uploadingPdfItem,
        attemptId,
        upload: {
          provider: 'BUNNY_STORAGE',
          method: 'PUT',
          uploadUrl: 'https://de-s3.storage.bunnycdn.com/zone/corrupt.pdf',
          headers: { 'Content-Type': 'application/pdf' },
          maxSizeBytes: 52_428_800,
          expiresAt: '2026-12-14T10:15:00.000Z',
        },
        sections: makeSections([uploadingPdfItem]),
      },
    });
    mockUploadPdfToBunnyStorage.mockResolvedValueOnce({ ok: true });
    mockCompleteLectureAttachmentUpload.mockResolvedValueOnce({
      ok: false,
      status: 400,
      code: 'ATTACHMENT_INVALID_UPLOADED_FILE',
      message: 'الملف المرفوع إلى وحدة التخزين ليس ملف PDF صالحاً.',
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    const outlineSection = await screen.findByRole('region', {
      name: copy.outline.heading,
    });
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: `${copy.outline.videos.toggleItemsCta}: ${SAMPLE_FREE_LECTURE.title}`,
      }),
    );

    const file = new File([new Uint8Array(1024)], 'corrupt.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(
      within(outlineSection).getByLabelText(
        copy.outline.attachments.titleLabel,
      ),
      { target: { value: 'ملف غير صالح بعد التحقق' } },
    );
    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.attachments.fileLabel),
      { target: { files: [file] } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.attachments.uploadCta,
      }),
    );

    await waitFor(() => {
      expect(mockCompleteLectureAttachmentUpload).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(mockFetchTeacherCourse).toHaveBeenCalledTimes(2);
    });
    const itemRow = outlineSection.querySelector(
      `[data-lecture-item-id="${failedPdfItem.id}"]`,
    ) as HTMLElement | null;
    if (!itemRow) {
      throw new Error('Expected failed PDF Attachment row to be rendered');
    }
    expect(
      await within(itemRow).findByText(
        copy.outline.attachments.statuses.FAILED,
      ),
    ).toBeInTheDocument();
    expect(
      within(itemRow).getByText(
        copy.outline.attachments.errors.invalidUploadedFile,
      ),
    ).toBeInTheDocument();
    expect(
      within(itemRow).getByLabelText(
        `${copy.outline.attachments.retryUploadCta}: ${failedPdfItem.title}`,
      ),
    ).toBeEnabled();
  });

  it('submits a DRAFT Course into IN_REVIEW when Teacher has fewer than 3 distinct approvals, and auto-publishes after 3', async () => {
    const submittedCourse: TeacherCourse = {
      ...SAMPLE_COURSE,
      status: 'IN_REVIEW',
      submittedAt: '2026-12-15T11:00:00.000Z',
    };

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: SAMPLE_SECTIONS,
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 2,
      },
    });
    mockSubmitTeacherCourse.mockResolvedValueOnce({
      ok: true,
      data: { course: submittedCourse },
    });

    const firstRender = render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(await screen.findByText(/2\s*\/\s*3/)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: copy.moderation.submitForReviewCta }),
    );

    await waitFor(() => {
      expect(mockSubmitTeacherCourse).toHaveBeenCalledWith(COURSE_ID);
    });
    expect(
      await screen.findByText(copy.notices.submittedForReviewSuccess),
    ).toBeInTheDocument();
    expect(
      screen.getByText(copy.moderation.inReviewNotice),
    ).toBeInTheDocument();

    firstRender.unmount();

    const autoPublishedCourse: TeacherCourse = {
      ...SAMPLE_COURSE,
      status: 'PUBLISHED',
      submittedAt: '2026-12-15T12:00:00.000Z',
      publishedAt: '2026-12-15T12:00:00.000Z',
    };

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: SAMPLE_COURSE,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: SAMPLE_SECTIONS,
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 3,
      },
    });
    mockSubmitTeacherCourse.mockResolvedValueOnce({
      ok: true,
      data: { course: autoPublishedCourse },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(
      await screen.findByText(copy.moderation.autoPublishUnlockedBadge),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: copy.moderation.publishNowCta }),
    );

    expect(
      await screen.findByText(copy.notices.autoPublishedSuccess),
    ).toBeInTheDocument();
    expect(
      screen.getByText(copy.moderation.publishedNotice),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: copy.moderation.viewPublicPageCta }),
    ).toHaveAttribute('href', `/courses/${COURSE_ID}`);
  });

  it('shows Admin rejection feedback on REJECTED Courses and keeps feedback visible after returning to DRAFT', async () => {
    const feedback = 'يرجى استكمال وصف الكورس وإضافة محاضرة تمهيدية.';
    const rejectedCourse: TeacherCourse = {
      ...SAMPLE_COURSE,
      status: 'REJECTED',
      submittedAt: '2026-12-15T10:00:00.000Z',
      reviewedAt: '2026-12-15T11:00:00.000Z',
      rejectionReason: feedback,
    };
    const returnedDraftCourse: TeacherCourse = {
      ...rejectedCourse,
      status: 'DRAFT',
    };

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: rejectedCourse,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: SAMPLE_SECTIONS,
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 1,
      },
    });
    mockReturnTeacherCourseToDraft.mockResolvedValueOnce({
      ok: true,
      data: { course: returnedDraftCourse },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(
      await screen.findByText(copy.moderation.rejectedNotice),
    ).toBeInTheDocument();
    expect(screen.getByText(feedback)).toBeInTheDocument();
    expect(screen.getByLabelText(copy.titleLabel)).toBeDisabled();

    fireEvent.click(
      screen.getByRole('button', { name: copy.moderation.returnToDraftCta }),
    );

    await waitFor(() => {
      expect(mockReturnTeacherCourseToDraft).toHaveBeenCalledWith(COURSE_ID);
    });
    expect(
      await screen.findByText(copy.notices.returnedToDraftSuccess),
    ).toBeInTheDocument();
    expect(
      screen.getByText(copy.moderation.previousRejectionHeading),
    ).toBeInTheDocument();
    expect(screen.getByText(feedback)).toBeInTheDocument();
    expect(screen.getByLabelText(copy.titleLabel)).toBeEnabled();
    expect(
      screen.getByRole('button', { name: copy.moderation.submitForReviewCta }),
    ).toBeEnabled();
  });

  it('allows adding new Sections/Lectures on PUBLISHED Courses while keeping edit locked, and supports Teacher unpublish and republish', async () => {
    const publishedCourse: TeacherCourse = {
      ...SAMPLE_COURSE,
      status: 'PUBLISHED',
      submittedAt: '2026-12-15T09:00:00.000Z',
      reviewedAt: '2026-12-15T09:30:00.000Z',
      adminApprovedAt: '2026-12-15T09:30:00.000Z',
      publishedAt: '2026-12-15T09:30:00.000Z',
    };
    const unpublishedCourse: TeacherCourse = {
      ...publishedCourse,
      status: 'UNPUBLISHED',
      unpublishedAt: '2026-12-15T10:00:00.000Z',
      unpublishedByRole: 'TEACHER',
      unpublishReason: null,
    };
    const republishedCourse: TeacherCourse = {
      ...publishedCourse,
      unpublishedAt: null,
      unpublishedByRole: null,
      unpublishReason: null,
    };
    const addedSection: CourseSection = {
      id: '80000000-0000-4000-8000-000000000009',
      courseId: COURSE_ID,
      title: 'وحدة مضافة بعد النشر',
      sortOrder: 3,
      lectures: [],
      createdAt: '2026-12-15T10:05:00.000Z',
      updatedAt: '2026-12-15T10:05:00.000Z',
    };
    const addedLecture = {
      id: '90000000-0000-4000-8000-000000000009',
      sectionId: addedSection.id,
      title: 'محاضرة مضافة بعد النشر',
      isFree: true,
      pricePiasters: null,
      sortOrder: 1,
      isPublished: true,
      unpublishedAt: null,
      unpublishReason: null,
      items: [] as CourseLectureItem[],
      createdAt: '2026-12-15T10:06:00.000Z',
      updatedAt: '2026-12-15T10:06:00.000Z',
    };
    const sectionsWithAddedSection = [...SAMPLE_SECTIONS, addedSection];
    const sectionsWithAddedLecture = [
      ...SAMPLE_SECTIONS,
      { ...addedSection, lectures: [addedLecture] },
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: publishedCourse,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: SAMPLE_SECTIONS,
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 1,
      },
    });
    mockCreateCourseSection.mockResolvedValueOnce({
      ok: true,
      data: {
        section: addedSection,
        sections: sectionsWithAddedSection,
      },
    });
    mockCreateSectionLecture.mockResolvedValueOnce({
      ok: true,
      data: {
        lecture: addedLecture,
        sections: sectionsWithAddedLecture,
      },
    });
    mockUnpublishTeacherCourse.mockResolvedValueOnce({
      ok: true,
      data: { course: unpublishedCourse },
    });
    mockRepublishTeacherCourse.mockResolvedValueOnce({
      ok: true,
      data: { course: republishedCourse },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(
      await screen.findByText(copy.outline.publishedAddOnlyNotice),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: copy.moderation.viewPublicPageCta }),
    ).toHaveAttribute('href', `/courses/${COURSE_ID}`);

    const outlineSection = screen.getByRole('region', {
      name: copy.outline.heading,
    });
    expect(
      within(outlineSection).getByRole('button', {
        name: copy.outline.addSectionCta,
      }),
    ).toBeEnabled();
    expect(
      within(outlineSection).queryByRole('button', {
        name: `${copy.outline.editSectionCta}: ${SAMPLE_SECTIONS[0]!.title}`,
      }),
    ).not.toBeInTheDocument();

    fireEvent.change(
      within(outlineSection).getByLabelText(copy.outline.sectionTitleLabel),
      { target: { value: 'وحدة مضافة بعد النشر' } },
    );
    fireEvent.click(
      within(outlineSection).getByRole('button', {
        name: copy.outline.addSectionCta,
      }),
    );

    expect(
      await within(outlineSection).findByText('وحدة مضافة بعد النشر'),
    ).toBeInTheDocument();

    // Add a new Lecture directly to the newly added Section on a PUBLISHED Course
    const addedSectionElement = outlineSection.querySelector(
      `[data-section-id="${addedSection.id}"]`,
    ) as HTMLElement | null;
    if (!addedSectionElement) {
      throw new Error('Expected added Section container to render');
    }
    fireEvent.click(
      within(addedSectionElement).getByRole('button', {
        name: copy.outline.addLectureCta,
      }),
    );
    fireEvent.change(
      within(addedSectionElement).getByLabelText(
        copy.outline.lectureTitleLabel,
      ),
      { target: { value: 'محاضرة مضافة بعد النشر' } },
    );
    fireEvent.click(
      within(addedSectionElement).getByRole('radio', {
        name: copy.outline.freePreviewOption,
      }),
    );
    fireEvent.click(
      within(addedSectionElement).getByRole('button', {
        name: copy.outline.saveNewLectureCta,
      }),
    );

    expect(
      await within(addedSectionElement).findByText('محاضرة مضافة بعد النشر'),
    ).toBeInTheDocument();
    expect(
      within(outlineSection).queryByRole('button', {
        name: `${copy.outline.editLectureCta}: محاضرة مضافة بعد النشر`,
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: copy.moderation.unpublishCta }),
    );
    expect(
      await screen.findByText(copy.notices.unpublishedSuccess),
    ).toBeInTheDocument();
    expect(
      screen.getByText(copy.moderation.teacherUnpublishedNotice),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: copy.moderation.republishCta }),
    );
    expect(
      await screen.findByText(copy.notices.republishedSuccess),
    ).toBeInTheDocument();
  });

  it('hides Teacher republish for Admin-unpublished Courses and surfaces Admin-unpublished Lecture badges', async () => {
    const adminUnpublishedCourse: TeacherCourse = {
      ...SAMPLE_COURSE,
      status: 'UNPUBLISHED',
      submittedAt: '2026-12-15T09:00:00.000Z',
      reviewedAt: '2026-12-15T09:30:00.000Z',
      adminApprovedAt: '2026-12-15T09:30:00.000Z',
      publishedAt: '2026-12-15T09:30:00.000Z',
      unpublishedAt: '2026-12-15T11:00:00.000Z',
      unpublishedByRole: 'ADMIN',
      unpublishReason: 'مخالفة سياسة المنصة',
    };
    const unpublishedLectureSections: CourseSection[] = [
      {
        ...SAMPLE_SECTIONS[0]!,
        lectures: [
          {
            ...SAMPLE_FREE_LECTURE,
            isPublished: false,
            unpublishedAt: '2026-12-15T10:50:00.000Z',
            unpublishReason: 'جودة الصوت غير واضحة',
          },
        ],
      },
    ];

    mockFetchTeacherCourse.mockResolvedValueOnce({
      state: 'ok',
      data: {
        course: adminUnpublishedCourse,
        permittedOfferings: [PHYSICS_SCIENCE_OFFERING],
        sections: unpublishedLectureSections,
        packages: [],
        minLecturePricePiasters: 1000,
        approvedCoursesCount: 1,
      },
    });

    render(
      <TeacherCourseEditorView courseId={COURSE_ID} messages={messages} />,
    );

    expect(
      await screen.findByText(copy.moderation.adminUnpublishedNotice),
    ).toBeInTheDocument();
    expect(screen.getByText(/مخالفة سياسة المنصة/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: copy.moderation.republishCta }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(copy.outline.lectureUnpublishedBadge),
    ).toBeInTheDocument();
    expect(screen.getByText(/جودة الصوت غير واضحة/)).toBeInTheDocument();
  });
});
