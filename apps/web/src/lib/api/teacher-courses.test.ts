import type {
  CreateCourseDraftInput,
  PermittedSubjectOfferingItem,
  TeacherCourse,
  TeacherCourseDetailResponse,
  TeacherCourseMutationResponse,
  TeacherCoursesResponse,
  UpdateCourseDraftInput,
} from '@ma3afer/shared';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  createTeacherCourseDraft,
  fetchTeacherCourse,
  fetchTeacherCourses,
  updateTeacherCourseDraft,
  type OpenApiCreateCourseDraftDto,
  type OpenApiPermittedSubjectOfferingItemDto,
  type OpenApiTeacherCourseDetailResponseDto,
  type OpenApiTeacherCourseDto,
  type OpenApiTeacherCourseMutationResponseDto,
  type OpenApiTeacherCoursesResponseDto,
  type OpenApiUpdateCourseDraftDto,
} from './teacher-courses';

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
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

describe('OpenAPI teacher courses contract alignment', () => {
  it('keeps generated Course DTOs aligned with @ma3afer/shared', () => {
    expectTypeOf<OpenApiPermittedSubjectOfferingItemDto>().toEqualTypeOf<PermittedSubjectOfferingItem>();
    expectTypeOf<OpenApiTeacherCourseDto>().toEqualTypeOf<TeacherCourse>();
    expectTypeOf<OpenApiTeacherCoursesResponseDto>().toEqualTypeOf<TeacherCoursesResponse>();
    expectTypeOf<OpenApiTeacherCourseDetailResponseDto>().toEqualTypeOf<TeacherCourseDetailResponse>();
    expectTypeOf<OpenApiTeacherCourseMutationResponseDto>().toEqualTypeOf<TeacherCourseMutationResponse>();
    expectTypeOf<OpenApiCreateCourseDraftDto>().toEqualTypeOf<CreateCourseDraftInput>();
    expectTypeOf<OpenApiUpdateCourseDraftDto>().toEqualTypeOf<UpdateCourseDraftInput>();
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
});
