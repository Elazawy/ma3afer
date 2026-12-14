import type {
  BunnyDirectUploadAuthorization,
  CourseLecture,
  CourseLectureItem,
  CourseLectureMutationResponse,
  CourseOutlineResponse,
  CourseSection,
  CourseSectionMutationResponse,
  CreateCourseDraftInput,
  CreateCourseSectionInput,
  CreateLectureVideoItemInput,
  CreateSectionLectureInput,
  LectureItemMutationResponse,
  LectureVideo,
  LectureVideoUploadResponse,
  PermittedSubjectOfferingItem,
  ReorderCourseSectionsInput,
  ReorderLectureItemsInput,
  ReorderSectionLecturesInput,
  ReportLectureVideoUploadFailureInput,
  RetryLectureVideoUploadInput,
  TeacherCourse,
  TeacherCourseDetailResponse,
  TeacherCourseMutationResponse,
  TeacherCoursesResponse,
  TeacherVideoPlaybackResponse,
  UpdateCourseDraftInput,
  UpdateCourseSectionInput,
  UpdateSectionLectureInput,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  authorizeTeacherVideoPlayback,
  completeLectureVideoUpload,
  createCourseSection,
  createLectureVideoItem,
  createSectionLecture,
  createTeacherCourseDraft,
  failLectureVideoUpload,
  fetchTeacherCourse,
  fetchTeacherCourses,
  reorderCourseSections,
  reorderLectureItems,
  reorderSectionLectures,
  retryLectureVideoUpload,
  syncLectureVideoStatus,
  updateCourseSection,
  updateSectionLecture,
  updateTeacherCourseDraft,
  type OpenApiBunnyDirectUploadAuthorizationDto,
  type OpenApiCourseLectureDto,
  type OpenApiCourseLectureItemDto,
  type OpenApiCourseLectureMutationResponseDto,
  type OpenApiCourseOutlineResponseDto,
  type OpenApiCourseSectionDto,
  type OpenApiCourseSectionMutationResponseDto,
  type OpenApiCreateCourseDraftDto,
  type OpenApiCreateCourseSectionDto,
  type OpenApiCreateLectureVideoItemDto,
  type OpenApiCreateSectionLectureDto,
  type OpenApiLectureItemMutationResponseDto,
  type OpenApiLectureVideoDto,
  type OpenApiLectureVideoUploadResponseDto,
  type OpenApiPermittedSubjectOfferingItemDto,
  type OpenApiReorderCourseSectionsDto,
  type OpenApiReorderLectureItemsDto,
  type OpenApiReorderSectionLecturesDto,
  type OpenApiReportLectureVideoUploadFailureDto,
  type OpenApiRetryLectureVideoUploadDto,
  type OpenApiTeacherCourseDetailResponseDto,
  type OpenApiTeacherCourseDto,
  type OpenApiTeacherCourseMutationResponseDto,
  type OpenApiTeacherCoursesResponseDto,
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
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:04:00.000Z',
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
  });

  it('maps GET /teacher/courses and GET /teacher/courses/:courseId across ok, not_found, auth/gate statuses, and errors', async () => {
    const listPayload: TeacherCoursesResponse = {
      courses: [sampleCourse],
      permittedOfferings: [sampleOffering],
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
      minLecturePricePiasters: 1000,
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
});
