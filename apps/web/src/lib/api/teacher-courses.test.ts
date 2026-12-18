import type {
  BunnyDirectUploadAuthorization,
  BunnyStorageDirectUploadAuthorization,
  CourseLecture,
  CourseLectureItem,
  CourseLectureMutationResponse,
  CourseOutlineResponse,
  CourseSection,
  CourseSectionMutationResponse,
  CreateCourseDraftInput,
  CreateCourseSectionInput,
  CreateLectureAttachmentItemInput,
  CreateLectureQuizImageUploadInput,
  CreateLectureVideoItemInput,
  CreateSectionLectureInput,
  LectureAttachment,
  LectureAttachmentUploadResponse,
  LectureItemMutationResponse,
  LectureQuizDetail,
  LectureQuizImageCompleteResponse,
  LectureQuizImageFailResponse,
  LectureQuizImageUploadResponse,
  LectureQuizSummary,
  LectureVideo,
  LectureVideoUploadResponse,
  PermittedSubjectOfferingItem,
  QuizImageAsset,
  QuizImageUploadAttemptInput,
  QuizImageUploadSummary,
  QuizOption,
  QuizQuestion,
  ReorderCourseSectionsInput,
  ReorderLectureItemsInput,
  ReorderSectionLecturesInput,
  AttachmentUploadAttemptInput,
  ReportLectureVideoUploadFailureInput,
  RetryLectureAttachmentUploadInput,
  RetryLectureVideoUploadInput,
  SaveLectureQuizItemInput,
  SaveQuizOptionInput,
  SaveQuizQuestionInput,
  TeacherAttachmentAccessResponse,
  TeacherCourse,
  TeacherCourseDetailResponse,
  TeacherCourseMutationResponse,
  TeacherCoursesResponse,
  TeacherLectureQuizDetailResponse,
  TeacherLectureQuizMutationResponse,
  TeacherVideoPlaybackResponse,
  UpdateCourseDraftInput,
  UpdateCourseSectionInput,
  UpdateSectionLectureInput,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  authorizeTeacherAttachmentAccess,
  authorizeTeacherVideoPlayback,
  completeLectureAttachmentUpload,
  completeLectureQuizImageUpload,
  completeLectureVideoUpload,
  createCourseSection,
  createLectureAttachmentItem,
  createLectureQuizImageUpload,
  createLectureQuizItem,
  createLectureVideoItem,
  createSectionLecture,
  createTeacherCourseDraft,
  failLectureAttachmentUpload,
  failLectureQuizImageUpload,
  failLectureVideoUpload,
  fetchTeacherCourse,
  fetchTeacherCourses,
  getTeacherLectureQuiz,
  reorderCourseSections,
  reorderLectureItems,
  reorderSectionLectures,
  republishTeacherCourse,
  retryLectureAttachmentUpload,
  retryLectureVideoUpload,
  returnTeacherCourseToDraft,
  submitTeacherCourse,
  syncLectureVideoStatus,
  unpublishTeacherCourse,
  updateCourseSection,
  updateLectureQuizItem,
  updateSectionLecture,
  updateTeacherCourseDraft,
  type OpenApiBunnyDirectUploadAuthorizationDto,
  type OpenApiBunnyStorageDirectUploadAuthorizationDto,
  type OpenApiCourseLectureDto,
  type OpenApiCourseLectureItemDto,
  type OpenApiCourseLectureMutationResponseDto,
  type OpenApiCourseOutlineResponseDto,
  type OpenApiCourseSectionDto,
  type OpenApiCourseSectionMutationResponseDto,
  type OpenApiCreateCourseDraftDto,
  type OpenApiCreateCourseSectionDto,
  type OpenApiCreateLectureAttachmentItemDto,
  type OpenApiCreateLectureQuizImageUploadDto,
  type OpenApiCreateLectureVideoItemDto,
  type OpenApiCreateSectionLectureDto,
  type OpenApiLectureAttachmentDto,
  type OpenApiLectureAttachmentUploadResponseDto,
  type OpenApiLectureItemMutationResponseDto,
  type OpenApiLectureQuizDetailDto,
  type OpenApiLectureQuizImageCompleteResponseDto,
  type OpenApiLectureQuizImageFailResponseDto,
  type OpenApiLectureQuizImageUploadResponseDto,
  type OpenApiLectureQuizSummaryDto,
  type OpenApiLectureVideoDto,
  type OpenApiLectureVideoUploadResponseDto,
  type OpenApiPermittedSubjectOfferingItemDto,
  type OpenApiQuizImageAssetDto,
  type OpenApiQuizImageUploadAttemptDto,
  type OpenApiQuizImageUploadSummaryDto,
  type OpenApiQuizOptionDto,
  type OpenApiQuizQuestionDto,
  type OpenApiReorderCourseSectionsDto,
  type OpenApiReorderLectureItemsDto,
  type OpenApiReorderSectionLecturesDto,
  type OpenApiAttachmentUploadAttemptDto,
  type OpenApiReportLectureVideoUploadFailureDto,
  type OpenApiRetryLectureAttachmentUploadDto,
  type OpenApiRetryLectureVideoUploadDto,
  type OpenApiSaveLectureQuizItemDto,
  type OpenApiSaveQuizOptionDto,
  type OpenApiSaveQuizQuestionDto,
  type OpenApiTeacherAttachmentAccessResponseDto,
  type OpenApiTeacherCourseDetailResponseDto,
  type OpenApiTeacherCourseDto,
  type OpenApiTeacherCourseMutationResponseDto,
  type OpenApiTeacherCoursesResponseDto,
  type OpenApiTeacherLectureQuizDetailResponseDto,
  type OpenApiTeacherLectureQuizMutationResponseDto,
  type OpenApiTeacherVideoPlaybackResponseDto,
  type OpenApiUpdateCourseDraftDto,
  type OpenApiUpdateCourseSectionDto,
  type OpenApiUpdateSectionLectureDto,
} from './teacher-courses';

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_ID = '80000000-0000-4000-8000-000000000001';
const LECTURE_ID_1 = '90000000-0000-4000-8000-000000000001';
const LECTURE_ID_2 = '90000000-0000-4000-8000-000000000002';
const ITEM_ID_1 = 'a0000000-0000-4000-8000-000000000001';
const VIDEO_ID_1 = 'b0000000-0000-4000-8000-000000000001';
const OFFERING_ID = '40000000-0000-4000-8000-000000000001';
const SUBJECT_ID = '30000000-0000-4000-8000-000000000001';
const GRADE_ID = '10000000-0000-4000-8000-000000000003';
const TRACK_ID = '20000000-0000-4000-8000-000000000003';

const sampleOffering: PermittedSubjectOfferingItem = {
  id: OFFERING_ID,
  subjectId: SUBJECT_ID,
  gradeId: GRADE_ID,
  trackId: TRACK_ID,
  subject: {
    id: SUBJECT_ID,
    slug: 'physics',
    nameAr: 'الفيزياء',
    sortOrder: 1,
  },
  grade: {
    id: GRADE_ID,
    slug: 'secondary-3',
    nameAr: 'الصف الثالث الثانوي',
    sortOrder: 3,
  },
  track: {
    id: TRACK_ID,
    slug: 'scientific-sciences',
    nameAr: 'علمي علوم',
    system: 'GENERAL_SECONDARY',
    sortOrder: 3,
  },
};

const sampleCourse: TeacherCourse = {
  id: COURSE_ID,
  title: 'فيزياء الثالث الثانوي',
  description: 'وصف تمهيدي للكورس',
  academicYear: '2026/2027',
  status: 'DRAFT',
  subjectOfferingId: OFFERING_ID,
  subjectOffering: sampleOffering,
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

const sampleFreeLecture: CourseLecture = {
  id: LECTURE_ID_1,
  sectionId: SECTION_ID,
  title: 'مقدمة التيار الكهربي',
  isFree: true,
  pricePiasters: null,
  sortOrder: 1,
  isPublished: true,
  unpublishedAt: null,
  unpublishReason: null,
  items: [],
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

const samplePaidLecture: CourseLecture = {
  id: LECTURE_ID_2,
  sectionId: SECTION_ID,
  title: 'قانون أوم',
  isFree: false,
  pricePiasters: 2500,
  sortOrder: 2,
  isPublished: true,
  unpublishedAt: null,
  unpublishReason: null,
  items: [],
  createdAt: '2026-12-14T10:05:00.000Z',
  updatedAt: '2026-12-14T10:05:00.000Z',
};

const sampleVideoItem: CourseLectureItem = {
  id: ITEM_ID_1,
  lectureId: LECTURE_ID_1,
  type: 'VIDEO',
  title: 'الجزء الأول',
  sortOrder: 1,
  video: {
    id: VIDEO_ID_1,
    status: 'READY',
    drmReady: true,
    encodeProgress: 100,
    durationSeconds: 420,
    fileName: 'part-1.mp4',
    mimeType: 'video/mp4',
    fileSizeBytes: 15_728_640,
    failureReason: null,
    uploadedAt: '2026-12-14T10:02:00.000Z',
    readyAt: '2026-12-14T10:04:00.000Z',
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T10:04:00.000Z',
  },
  attachment: null,
  quiz: null,
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:04:00.000Z',
};

const sampleAttachmentItem: CourseLectureItem = {
  id: 'a0000000-0000-4000-8000-000000000002',
  lectureId: LECTURE_ID_1,
  type: 'ATTACHMENT',
  title: 'ملزمة الفصل الأول',
  sortOrder: 2,
  video: null,
  attachment: {
    id: 'c0000000-0000-4000-8000-000000000001',
    status: 'READY',
    fileName: 'chapter-1.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 1_048_576,
    failureCode: null,
    uploadedAt: '2026-12-14T10:02:00.000Z',
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T10:02:00.000Z',
  },
  quiz: null,
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:02:00.000Z',
};

const sampleSection: CourseSection = {
  id: SECTION_ID,
  courseId: COURSE_ID,
  title: 'الوحدة الأولى: الكهربية',
  sortOrder: 1,
  lectures: [sampleFreeLecture, samplePaidLecture],
  createdAt: '2026-12-14T09:55:00.000Z',
  updatedAt: '2026-12-14T10:05:00.000Z',
};

describe('OpenAPI teacher courses contract alignment', () => {
  it('keeps generated Course and outline DTOs aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiPermittedSubjectOfferingItemDto>().toEqualTypeOf<PermittedSubjectOfferingItem>();
    expectTypeOf<OpenApiTeacherCourseDto>().toEqualTypeOf<TeacherCourse>();
    expectTypeOf<OpenApiTeacherCoursesResponseDto>().toEqualTypeOf<TeacherCoursesResponse>();
    expectTypeOf<OpenApiTeacherCourseDetailResponseDto>().toEqualTypeOf<TeacherCourseDetailResponse>();
    expectTypeOf<OpenApiTeacherCourseMutationResponseDto>().toEqualTypeOf<TeacherCourseMutationResponse>();
    expectTypeOf<OpenApiCreateCourseDraftDto>().toEqualTypeOf<CreateCourseDraftInput>();
    expectTypeOf<OpenApiUpdateCourseDraftDto>().toEqualTypeOf<UpdateCourseDraftInput>();
    expectTypeOf<OpenApiCourseLectureDto>().toEqualTypeOf<CourseLecture>();
    expectTypeOf<OpenApiCourseSectionDto>().toEqualTypeOf<CourseSection>();
    expectTypeOf<OpenApiCreateCourseSectionDto>().toEqualTypeOf<CreateCourseSectionInput>();
    expectTypeOf<OpenApiUpdateCourseSectionDto>().toEqualTypeOf<UpdateCourseSectionInput>();
    expectTypeOf<OpenApiReorderCourseSectionsDto>().toEqualTypeOf<ReorderCourseSectionsInput>();
    expectTypeOf<OpenApiCreateSectionLectureDto>().toEqualTypeOf<CreateSectionLectureInput>();
    expectTypeOf<OpenApiUpdateSectionLectureDto>().toEqualTypeOf<UpdateSectionLectureInput>();
    expectTypeOf<OpenApiReorderSectionLecturesDto>().toEqualTypeOf<ReorderSectionLecturesInput>();
    expectTypeOf<OpenApiCourseSectionMutationResponseDto>().toEqualTypeOf<CourseSectionMutationResponse>();
    expectTypeOf<OpenApiCourseLectureMutationResponseDto>().toEqualTypeOf<CourseLectureMutationResponse>();
    expectTypeOf<OpenApiCourseOutlineResponseDto>().toEqualTypeOf<CourseOutlineResponse>();
    expectTypeOf<OpenApiLectureVideoDto>().toEqualTypeOf<LectureVideo>();
    expectTypeOf<OpenApiCourseLectureItemDto>().toEqualTypeOf<CourseLectureItem>();
    expectTypeOf<OpenApiBunnyDirectUploadAuthorizationDto>().toEqualTypeOf<BunnyDirectUploadAuthorization>();
    expectTypeOf<OpenApiCreateLectureVideoItemDto>().toEqualTypeOf<CreateLectureVideoItemInput>();
    expectTypeOf<OpenApiReportLectureVideoUploadFailureDto>().toEqualTypeOf<ReportLectureVideoUploadFailureInput>();
    expectTypeOf<OpenApiRetryLectureVideoUploadDto>().toEqualTypeOf<RetryLectureVideoUploadInput>();
    expectTypeOf<OpenApiReorderLectureItemsDto>().toEqualTypeOf<ReorderLectureItemsInput>();
    expectTypeOf<OpenApiLectureVideoUploadResponseDto>().toEqualTypeOf<LectureVideoUploadResponse>();
    expectTypeOf<OpenApiLectureItemMutationResponseDto>().toEqualTypeOf<LectureItemMutationResponse>();
    expectTypeOf<OpenApiTeacherVideoPlaybackResponseDto>().toEqualTypeOf<TeacherVideoPlaybackResponse>();
    expectTypeOf<OpenApiLectureAttachmentDto>().toEqualTypeOf<LectureAttachment>();
    expectTypeOf<OpenApiBunnyStorageDirectUploadAuthorizationDto>().toEqualTypeOf<BunnyStorageDirectUploadAuthorization>();
    expectTypeOf<OpenApiCreateLectureAttachmentItemDto>().toEqualTypeOf<CreateLectureAttachmentItemInput>();
    expectTypeOf<OpenApiAttachmentUploadAttemptDto>().toEqualTypeOf<AttachmentUploadAttemptInput>();
    expectTypeOf<OpenApiRetryLectureAttachmentUploadDto>().toEqualTypeOf<RetryLectureAttachmentUploadInput>();
    expectTypeOf<OpenApiLectureAttachmentUploadResponseDto>().toEqualTypeOf<LectureAttachmentUploadResponse>();
    expectTypeOf<OpenApiTeacherAttachmentAccessResponseDto>().toEqualTypeOf<TeacherAttachmentAccessResponse>();
    expectTypeOf<OpenApiLectureQuizSummaryDto>().toEqualTypeOf<LectureQuizSummary>();
    expectTypeOf<OpenApiSaveQuizOptionDto>().toEqualTypeOf<SaveQuizOptionInput>();
    expectTypeOf<OpenApiSaveQuizQuestionDto>().toEqualTypeOf<SaveQuizQuestionInput>();
    expectTypeOf<OpenApiSaveLectureQuizItemDto>().toEqualTypeOf<SaveLectureQuizItemInput>();
    expectTypeOf<OpenApiQuizOptionDto>().toEqualTypeOf<QuizOption>();
    expectTypeOf<OpenApiQuizQuestionDto>().toEqualTypeOf<QuizQuestion>();
    expectTypeOf<OpenApiLectureQuizDetailDto>().toEqualTypeOf<LectureQuizDetail>();
    expectTypeOf<OpenApiTeacherLectureQuizDetailResponseDto>().toEqualTypeOf<TeacherLectureQuizDetailResponse>();
    expectTypeOf<OpenApiTeacherLectureQuizMutationResponseDto>().toEqualTypeOf<TeacherLectureQuizMutationResponse>();
    expectTypeOf<OpenApiQuizImageAssetDto>().toEqualTypeOf<QuizImageAsset>();
    expectTypeOf<OpenApiQuizImageUploadSummaryDto>().toEqualTypeOf<QuizImageUploadSummary>();
    expectTypeOf<OpenApiCreateLectureQuizImageUploadDto>().toEqualTypeOf<CreateLectureQuizImageUploadInput>();
    expectTypeOf<OpenApiQuizImageUploadAttemptDto>().toEqualTypeOf<QuizImageUploadAttemptInput>();
    expectTypeOf<OpenApiLectureQuizImageUploadResponseDto>().toEqualTypeOf<LectureQuizImageUploadResponse>();
    expectTypeOf<OpenApiLectureQuizImageCompleteResponseDto>().toEqualTypeOf<LectureQuizImageCompleteResponse>();
    expectTypeOf<OpenApiLectureQuizImageFailResponseDto>().toEqualTypeOf<LectureQuizImageFailResponse>();
  });

  it('maps GET /teacher/courses and GET /teacher/courses/:courseId across ok, not_found, auth/gate statuses, and errors', async () => {
    const listPayload: TeacherCoursesResponse = {
      courses: [sampleCourse],
      permittedOfferings: [sampleOffering],
      approvedCoursesCount: 0,
    };

    expect(
      await fetchTeacherCourses({
        baseUrl: 'http://localhost:3000',
        fetch: async (input, init) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            'http://localhost:3000/teacher/courses',
          );
          expect(req?.credentials ?? init?.credentials).toBe('include');
          return new Response(JSON.stringify(listPayload), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      }),
    ).toEqual({ state: 'ok', data: listPayload });

    expect(
      await fetchTeacherCourses({
        baseUrl: 'http://localhost:3000',
        fetch: async () => new Response(null, { status: 401 }),
      }),
    ).toEqual({ state: 'unauthenticated' });

    expect(
      await fetchTeacherCourses({
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify({ code: 'ONBOARDING_REQUIRED' }), {
            status: 403,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'onboarding_required' });

    expect(
      await fetchTeacherCourses({
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify({ code: 'TEACHER_APPROVAL_REQUIRED' }), {
            status: 403,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'approval_required' });

    expect(
      await fetchTeacherCourses({
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify({ code: 'ROLE_FORBIDDEN' }), {
            status: 403,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'forbidden' });

    const detailPayload: TeacherCourseDetailResponse = {
      course: sampleCourse,
      permittedOfferings: [sampleOffering],
      sections: [sampleSection],
      packages: [],
      minLecturePricePiasters: 1000,
      approvedCoursesCount: 2,
    };

    expect(
      await fetchTeacherCourse(COURSE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify(detailPayload), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'ok', data: detailPayload });

    expect(
      await fetchTeacherCourse(COURSE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify({ code: 'COURSE_NOT_FOUND' }), {
            status: 404,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'not_found' });

    expect(
      await fetchTeacherCourse('not-a-uuid', {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(JSON.stringify({ code: 'VALIDATION_ERROR' }), {
            status: 400,
            headers: { 'content-type': 'application/json' },
          }),
      }),
    ).toEqual({ state: 'not_found' });
  });

  it('calls POST /teacher/courses and PATCH /teacher/courses/:courseId with credentials and surfaces structured errors', async () => {
    const mutationPayload: TeacherCourseMutationResponse = {
      course: sampleCourse,
    };

    const createOk = await createTeacherCourseDraft(
      {
        subjectOfferingId: OFFERING_ID,
        academicYear: '2026/2027',
        title: 'فيزياء الثالث الثانوي',
        description: 'وصف تمهيدي للكورس',
      },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async (input, init) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            'http://localhost:3000/teacher/courses',
          );
          expect(req?.method ?? init?.method).toBe('POST');
          expect(req?.credentials ?? init?.credentials).toBe('include');
          return new Response(JSON.stringify(mutationPayload), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          });
        },
      },
    );
    expect(createOk).toEqual({ ok: true, data: mutationPayload });

    const createForbidden = await createTeacherCourseDraft(
      {
        subjectOfferingId: OFFERING_ID,
        academicYear: '2026/2027',
        title: 'فيزياء الثالث الثانوي',
      },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(
            JSON.stringify({
              statusCode: 403,
              code: 'TEACHING_PERMISSION_REQUIRED',
              message:
                'لا تمتلك صلاحية تدريس معتمدة لهذه المادة وهذا الصف الدراسي.',
            }),
            { status: 403, headers: { 'content-type': 'application/json' } },
          ),
      },
    );
    expect(createForbidden).toMatchObject({
      ok: false,
      status: 403,
      code: 'TEACHING_PERMISSION_REQUIRED',
    });

    const updateOk = await updateTeacherCourseDraft(
      COURSE_ID,
      { title: 'عنوان محدّث للكورس' },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async (input, init) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/teacher/courses/${COURSE_ID}`,
          );
          expect(req?.method ?? init?.method).toBe('PATCH');
          expect(req?.credentials ?? init?.credentials).toBe('include');
          return new Response(JSON.stringify(mutationPayload), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      },
    );
    expect(updateOk).toEqual({ ok: true, data: mutationPayload });
  });

  it('calls Course outline Section and Lecture endpoints and surfaces LECTURE_PRICE_BELOW_MINIMUM details', async () => {
    const sectionMutation: CourseSectionMutationResponse = {
      section: sampleSection,
      sections: [sampleSection],
    };
    const lectureMutation: CourseLectureMutationResponse = {
      lecture: samplePaidLecture,
      sections: [sampleSection],
    };
    const outlineResponse: CourseOutlineResponse = {
      sections: [sampleSection],
    };

    expect(
      await createCourseSection(
        COURSE_ID,
        { title: 'الوحدة الأولى: الكهربية' },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input, init) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections`,
            );
            expect(req?.method ?? init?.method).toBe('POST');
            return new Response(JSON.stringify(sectionMutation), {
              status: 201,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: sectionMutation });

    expect(
      await updateCourseSection(
        COURSE_ID,
        SECTION_ID,
        { title: 'الوحدة المعدلة' },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input, init) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}`,
            );
            expect(req?.method ?? init?.method).toBe('PATCH');
            return new Response(JSON.stringify(sectionMutation), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: sectionMutation });

    expect(
      await reorderCourseSections(
        COURSE_ID,
        { sectionIds: [SECTION_ID] },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input, init) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/reorder`,
            );
            expect(req?.method ?? init?.method).toBe('PUT');
            return new Response(JSON.stringify(outlineResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: outlineResponse });

    expect(
      await createSectionLecture(
        COURSE_ID,
        SECTION_ID,
        { title: 'قانون أوم', isFree: false, pricePiasters: 2500 },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input, init) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}/lectures`,
            );
            expect(req?.method ?? init?.method).toBe('POST');
            return new Response(JSON.stringify(lectureMutation), {
              status: 201,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: lectureMutation });

    const belowMinResult = await updateSectionLecture(
      COURSE_ID,
      SECTION_ID,
      LECTURE_ID_2,
      { pricePiasters: 1500 },
      {
        baseUrl: 'http://localhost:3000',
        fetch: async (input, init) => {
          const req = input instanceof Request ? input : null;
          expect(req ? req.url : String(input)).toBe(
            `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}/lectures/${LECTURE_ID_2}`,
          );
          expect(req?.method ?? init?.method).toBe('PATCH');
          return new Response(
            JSON.stringify({
              statusCode: 400,
              code: 'LECTURE_PRICE_BELOW_MINIMUM',
              minPricePiasters: 2500,
              message:
                'الحد الأدنى لسعر المحاضرة المدفوعة هو 25 ج.م (2500 قرش).',
              fieldErrors: {
                pricePiasters:
                  'الحد الأدنى لسعر المحاضرة المدفوعة هو 25 ج.م (2500 قرش).',
              },
            }),
            { status: 400, headers: { 'content-type': 'application/json' } },
          );
        },
      },
    );
    expect(belowMinResult).toMatchObject({
      ok: false,
      status: 400,
      code: 'LECTURE_PRICE_BELOW_MINIMUM',
      minPricePiasters: 2500,
    });

    expect(
      await reorderSectionLectures(
        COURSE_ID,
        SECTION_ID,
        { lectureIds: [LECTURE_ID_2, LECTURE_ID_1] },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input, init) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}/lectures/reorder`,
            );
            expect(req?.method ?? init?.method).toBe('PUT');
            return new Response(JSON.stringify(outlineResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: outlineResponse });
  });

  it('calls Lecture Video upload, lifecycle, retry, sync, playback, and reorder endpoints', async () => {
    const uploadAuth: BunnyDirectUploadAuthorization = {
      provider: 'BUNNY_STREAM',
      protocol: 'TUS',
      endpoint: 'https://video.bunnycdn.com/tusupload',
      libraryId: '12345',
      videoId: 'bunny-guid-1',
      authorizationSignature: 'sig123',
      authorizationExpire: 1797250000,
      expiresAt: '2026-12-14T11:00:00.000Z',
    };
    const uploadResponse: LectureVideoUploadResponse = {
      item: sampleVideoItem,
      upload: uploadAuth,
      sections: [sampleSection],
    };
    const itemMutation: LectureItemMutationResponse = {
      item: sampleVideoItem,
      sections: [sampleSection],
    };
    const playbackResponse: TeacherVideoPlaybackResponse = {
      itemId: ITEM_ID_1,
      videoId: VIDEO_ID_1,
      provider: 'BUNNY_STREAM',
      embedUrl:
        'https://iframe.mediadelivery.net/embed/12345/bunny-guid-1?token=t&expires=1797250000',
      expiresAt: '2026-12-14T10:10:00.000Z',
      drmEnabled: true,
      durationSeconds: 420,
    };
    const outlineResponse: CourseOutlineResponse = {
      sections: [sampleSection],
    };

    expect(
      await createLectureVideoItem(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        { title: 'الجزء الأول', fileName: 'part-1.mp4', mimeType: 'video/mp4' },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(uploadResponse), {
              status: 201,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: uploadResponse });

    expect(
      await completeLectureVideoUpload(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        ITEM_ID_1,
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(itemMutation), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: itemMutation });

    expect(
      await failLectureVideoUpload(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        ITEM_ID_1,
        { reason: 'network' },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(itemMutation), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: itemMutation });

    expect(
      await retryLectureVideoUpload(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        ITEM_ID_1,
        { fileName: 'retry.mp4' },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(uploadResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: uploadResponse });

    expect(
      await syncLectureVideoStatus(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        ITEM_ID_1,
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(itemMutation), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: itemMutation });

    expect(
      await authorizeTeacherVideoPlayback(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        ITEM_ID_1,
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(playbackResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: playbackResponse });

    expect(
      await reorderLectureItems(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        { itemIds: [ITEM_ID_1] },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(outlineResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: outlineResponse });
  });

  it('calls PDF Attachment upload, complete, fail, retry, and signed access endpoints', async () => {
    const attemptId = 'ae000000-0000-4000-8000-000000000001';
    const checksumSha256 = '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=';
    const uploadAuth: BunnyStorageDirectUploadAuthorization = {
      provider: 'BUNNY_STORAGE',
      method: 'PUT',
      uploadUrl:
        'https://de-s3.storage.bunnycdn.com/ma3afer-zone/courses/1/lectures/2/attachments/doc.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256',
      headers: {
        'Content-Type': 'application/pdf',
      },
      maxSizeBytes: 52_428_800,
      expiresAt: '2026-12-14T10:15:00.000Z',
    };
    const uploadResponse: LectureAttachmentUploadResponse = {
      item: sampleAttachmentItem,
      attemptId,
      upload: uploadAuth,
      sections: [sampleSection],
    };
    const itemMutation: LectureItemMutationResponse = {
      item: sampleAttachmentItem,
      sections: [sampleSection],
    };
    const accessResponse: TeacherAttachmentAccessResponse = {
      itemId: sampleAttachmentItem.id,
      attachmentId: sampleAttachmentItem.attachment!.id,
      provider: 'BUNNY_STORAGE',
      url: 'https://cdn.mo3afer.com/courses/1/lectures/2/attachments/doc.pdf?token=HS256-abc&expires=1797250000',
      expiresAt: '2026-12-14T10:05:00.000Z',
      fileName: 'chapter-1.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 1_048_576,
    };

    expect(
      await createLectureAttachmentItem(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        {
          checksumSha256,
          title: 'ملزمة الفصل الأول',
          fileName: 'chapter-1.pdf',
          mimeType: 'application/pdf',
          fileSizeBytes: 1_048_576,
        },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(uploadResponse), {
              status: 201,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: uploadResponse });

    expect(
      await completeLectureAttachmentUpload(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        sampleAttachmentItem.id,
        { attemptId },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(itemMutation), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: itemMutation });

    expect(
      await failLectureAttachmentUpload(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        sampleAttachmentItem.id,
        { attemptId },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(itemMutation), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: itemMutation });

    expect(
      await retryLectureAttachmentUpload(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        sampleAttachmentItem.id,
        {
          fileName: 'chapter-1-v2.pdf',
          checksumSha256,
          mimeType: 'application/pdf',
          fileSizeBytes: 1048576,
        },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(uploadResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: uploadResponse });

    expect(
      await authorizeTeacherAttachmentAccess(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        sampleAttachmentItem.id,
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(JSON.stringify(accessResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
        },
      ),
    ).toEqual({ ok: true, data: accessResponse });
  });

  it('calls Lecture Quiz create, get detail, update endpoints and maps structured errors', async () => {
    const quizItemId = 'a0000000-0000-4000-8000-000000000003';
    const quizId = 'd0000000-0000-4000-8000-000000000001';
    const q1Id = 'e0000000-0000-4000-8000-000000000001';
    const o1Id = 'f0000000-0000-4000-8000-000000000001';
    const o2Id = 'f0000000-0000-4000-8000-000000000002';

    const quizSummary: LectureQuizSummary = {
      id: quizId,
      passingScorePercent: 60,
      timeLimitMinutes: 20,
      shuffleQuestions: true,
      shuffleOptions: false,
      questionCount: 1,
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    };
    const quizItem: CourseLectureItem = {
      id: quizItemId,
      lectureId: LECTURE_ID_1,
      type: 'QUIZ',
      title: 'اختبار الفصل الأول',
      sortOrder: 3,
      video: null,
      attachment: null,
      quiz: quizSummary,
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    };
    const quizDetail: LectureQuizDetail = {
      ...quizSummary,
      questions: [
        {
          id: q1Id,
          type: 'TRUE_FALSE',
          prompt: 'الأمبير هو وحدة قياس شدة التيار.',
          image: null,
          sortOrder: 1,
          options: [
            {
              id: o1Id,
              text: 'صح',
              image: null,
              isCorrect: true,
              sortOrder: 1,
              createdAt: '2026-12-15T10:00:00.000Z',
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
            {
              id: o2Id,
              text: 'خطأ',
              image: null,
              isCorrect: false,
              sortOrder: 2,
              createdAt: '2026-12-15T10:00:00.000Z',
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
          ],
          createdAt: '2026-12-15T10:00:00.000Z',
          updatedAt: '2026-12-15T10:00:00.000Z',
        },
      ],
    };

    const payload: SaveLectureQuizItemInput = {
      title: 'اختبار الفصل الأول',
      passingScorePercent: 60,
      timeLimitMinutes: 20,
      shuffleQuestions: true,
      shuffleOptions: false,
      questions: [
        {
          type: 'TRUE_FALSE',
          prompt: 'الأمبير هو وحدة قياس شدة التيار.',
          options: [
            { text: 'صح', isCorrect: true },
            { text: 'خطأ', isCorrect: false },
          ],
        },
      ],
    };

    const mutationResponse: TeacherLectureQuizMutationResponse = {
      item: quizItem,
      quiz: quizDetail,
      sections: [sampleSection],
    };
    const detailResponse: TeacherLectureQuizDetailResponse = {
      item: quizItem,
      quiz: quizDetail,
    };

    expect(
      await createLectureQuizItem(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        payload,
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input, init) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}/lectures/${LECTURE_ID_1}/items/quizzes`,
            );
            expect(req?.method ?? init?.method).toBe('POST');
            return new Response(JSON.stringify(mutationResponse), {
              status: 201,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: mutationResponse });

    expect(
      await getTeacherLectureQuiz(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        quizItemId,
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input, init) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}/lectures/${LECTURE_ID_1}/items/${quizItemId}/quiz`,
            );
            expect(req?.method ?? init?.method).toBe('GET');
            return new Response(JSON.stringify(detailResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: detailResponse });

    expect(
      await updateLectureQuizItem(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        quizItemId,
        payload,
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input, init) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}/lectures/${LECTURE_ID_1}/items/${quizItemId}/quiz`,
            );
            expect(req?.method ?? init?.method).toBe('PUT');
            return new Response(JSON.stringify(mutationResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: mutationResponse });

    expect(
      await updateLectureQuizItem(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        quizItemId,
        payload,
        {
          baseUrl: 'http://localhost:3000',
          fetch: async () =>
            new Response(
              JSON.stringify({
                statusCode: 400,
                code: 'VALIDATION_ERROR',
                message: 'يجب تحديد إجابة صحيحة واحدة بالضبط لكل سؤال.',
              }),
              {
                status: 400,
                headers: { 'content-type': 'application/json' },
              },
            ),
        },
      ),
    ).toEqual({
      ok: false,
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'يجب تحديد إجابة صحيحة واحدة بالضبط لكل سؤال.',
    });
  });

  it('calls POST quiz-images upload init, upload-complete, and upload-failed routes and validates schemas', async () => {
    const imageId = '11000000-0000-4000-8000-000000000001';
    const attemptId = '22000000-0000-4000-8000-000000000001';
    const checksumSha256 = 'MV1Cm3cUzttq0ErDEkAUUldpJjBFfzyIJTxb7OrHYCc=';

    const initResponse: LectureQuizImageUploadResponse = {
      attemptId,
      image: {
        id: imageId,
        status: 'UPLOADING',
        fileName: 'circuit.png',
        mimeType: 'image/png',
        fileSizeBytes: 2048,
        uploadedAt: null,
        createdAt: '2026-12-15T10:00:00.000Z',
        updatedAt: '2026-12-15T10:00:00.000Z',
      },
      upload: {
        provider: 'BUNNY_STORAGE',
        method: 'PUT',
        uploadUrl:
          'https://de-s3.storage.bunnycdn.test/zone/courses/1/lectures/2/quiz-images/img.png?X-Amz-Signature=deadbeef',
        headers: {
          'Content-Type': 'image/png',
          'x-amz-checksum-sha256': checksumSha256,
        },
        maxSizeBytes: 5 * 1024 * 1024,
        expiresAt: '2026-12-15T10:15:00.000Z',
      },
    };
    const completeResponse: LectureQuizImageCompleteResponse = {
      image: {
        id: imageId,
        fileName: 'circuit.png',
        mimeType: 'image/png',
        fileSizeBytes: 2048,
        url: 'https://cdn.mo3afer.test/courses/1/lectures/2/quiz-images/img.png?token=HS256-abc&expires=1797250000',
        urlExpiresAt: '2026-12-15T10:05:00.000Z',
        uploadedAt: '2026-12-15T10:00:05.000Z',
      },
    };
    const failResponse: LectureQuizImageFailResponse = {
      image: {
        ...initResponse.image,
        status: 'FAILED',
      },
    };

    expect(
      await createLectureQuizImageUpload(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        {
          fileName: 'circuit.png',
          mimeType: 'image/png',
          fileSizeBytes: 2048,
          checksumSha256,
          clientUploadId: 'quiz-img-client-01',
        },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}/lectures/${LECTURE_ID_1}/quiz-images`,
            );
            return new Response(JSON.stringify(initResponse), {
              status: 201,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: initResponse });

    expect(
      await completeLectureQuizImageUpload(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        imageId,
        { attemptId },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}/lectures/${LECTURE_ID_1}/quiz-images/${imageId}/upload-complete`,
            );
            return new Response(JSON.stringify(completeResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: completeResponse });

    expect(
      await failLectureQuizImageUpload(
        COURSE_ID,
        SECTION_ID,
        LECTURE_ID_1,
        imageId,
        { attemptId },
        {
          baseUrl: 'http://localhost:3000',
          fetch: async (input) => {
            const req = input instanceof Request ? input : null;
            expect(req ? req.url : String(input)).toBe(
              `http://localhost:3000/teacher/courses/${COURSE_ID}/sections/${SECTION_ID}/lectures/${LECTURE_ID_1}/quiz-images/${imageId}/upload-failed`,
            );
            return new Response(JSON.stringify(failResponse), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          },
        },
      ),
    ).toEqual({ ok: true, data: failResponse });
  });

  it('calls Teacher Course moderation lifecycle endpoints (submit, return-to-draft, unpublish, republish)', async () => {
    const inReviewCourse: TeacherCourse = {
      ...sampleCourse,
      status: 'IN_REVIEW',
      submittedAt: '2026-12-15T10:00:00.000Z',
    };
    const draftAfterReturn: TeacherCourse = {
      ...sampleCourse,
      status: 'DRAFT',
      reviewedAt: '2026-12-15T11:00:00.000Z',
      rejectionReason: 'يرجى إضافة معاينة مجانية.',
    };
    const teacherUnpublished: TeacherCourse = {
      ...sampleCourse,
      status: 'UNPUBLISHED',
      publishedAt: '2026-12-15T12:00:00.000Z',
      unpublishedAt: '2026-12-15T13:00:00.000Z',
      unpublishedByRole: 'TEACHER',
    };
    const republished: TeacherCourse = {
      ...sampleCourse,
      status: 'PUBLISHED',
      publishedAt: '2026-12-15T14:00:00.000Z',
    };

    const cases: Array<{
      path: string;
      course: TeacherCourse;
      run: () => ReturnType<typeof submitTeacherCourse>;
    }> = [
      {
        path: `/teacher/courses/${COURSE_ID}/submit`,
        course: inReviewCourse,
        run: () =>
          submitTeacherCourse(COURSE_ID, {
            baseUrl: 'http://localhost:3000',
            fetch: async (input, init) => {
              const req = input instanceof Request ? input : null;
              expect(req ? req.url : String(input)).toBe(
                `http://localhost:3000/teacher/courses/${COURSE_ID}/submit`,
              );
              expect(req?.method ?? init?.method).toBe('POST');
              return new Response(JSON.stringify({ course: inReviewCourse }), {
                status: 200,
                headers: { 'content-type': 'application/json' },
              });
            },
          }),
      },
      {
        path: `/teacher/courses/${COURSE_ID}/return-to-draft`,
        course: draftAfterReturn,
        run: () =>
          returnTeacherCourseToDraft(COURSE_ID, {
            baseUrl: 'http://localhost:3000',
            fetch: async (input, init) => {
              const req = input instanceof Request ? input : null;
              expect(req ? req.url : String(input)).toBe(
                `http://localhost:3000/teacher/courses/${COURSE_ID}/return-to-draft`,
              );
              expect(req?.method ?? init?.method).toBe('POST');
              return new Response(
                JSON.stringify({ course: draftAfterReturn }),
                {
                  status: 200,
                  headers: { 'content-type': 'application/json' },
                },
              );
            },
          }),
      },
      {
        path: `/teacher/courses/${COURSE_ID}/unpublish`,
        course: teacherUnpublished,
        run: () =>
          unpublishTeacherCourse(COURSE_ID, {
            baseUrl: 'http://localhost:3000',
            fetch: async (input, init) => {
              const req = input instanceof Request ? input : null;
              expect(req ? req.url : String(input)).toBe(
                `http://localhost:3000/teacher/courses/${COURSE_ID}/unpublish`,
              );
              expect(req?.method ?? init?.method).toBe('POST');
              return new Response(
                JSON.stringify({ course: teacherUnpublished }),
                {
                  status: 200,
                  headers: { 'content-type': 'application/json' },
                },
              );
            },
          }),
      },
      {
        path: `/teacher/courses/${COURSE_ID}/republish`,
        course: republished,
        run: () =>
          republishTeacherCourse(COURSE_ID, {
            baseUrl: 'http://localhost:3000',
            fetch: async (input, init) => {
              const req = input instanceof Request ? input : null;
              expect(req ? req.url : String(input)).toBe(
                `http://localhost:3000/teacher/courses/${COURSE_ID}/republish`,
              );
              expect(req?.method ?? init?.method).toBe('POST');
              return new Response(JSON.stringify({ course: republished }), {
                status: 200,
                headers: { 'content-type': 'application/json' },
              });
            },
          }),
      },
    ];

    for (const testCase of cases) {
      expect(await testCase.run()).toEqual({
        ok: true,
        data: { course: testCase.course },
      });
    }

    expect(
      await republishTeacherCourse(COURSE_ID, {
        baseUrl: 'http://localhost:3000',
        fetch: async () =>
          new Response(
            JSON.stringify({
              statusCode: 403,
              code: 'COURSE_REPUBLISH_FORBIDDEN',
              message: 'تم إيقاف النشر بواسطة الإدارة.',
            }),
            { status: 403, headers: { 'content-type': 'application/json' } },
          ),
      }),
    ).toMatchObject({
      ok: false,
      status: 403,
      code: 'COURSE_REPUBLISH_FORBIDDEN',
    });
  });
});
