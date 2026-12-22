import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { OpenAPIObject } from '@nestjs/swagger';
import { generateOpenApiDocument } from './generate-openapi-document';
import { serializeOpenApiDocument, shouldExposeOpenApi } from './openapi';

describe('OpenAPI 3 document generation', () => {
  let doc: OpenAPIObject;

  beforeAll(async () => {
    doc = await generateOpenApiDocument();
  });

  it('emits a valid OpenAPI 3 specification with Ma3afer API metadata', () => {
    expect(doc.openapi).toMatch(/^3\.0\./);
    expect(doc.info.title).toBe('Ma3afer API');
  });

  it('documents GET /health with 200 and 503 HealthResponseDto responses and omits root boilerplate', () => {
    expect(doc.paths['/']).toBeUndefined();

    const healthGet = doc.paths['/health']?.get;
    expect(healthGet).toBeDefined();
    expect(healthGet?.operationId).toBe('getHealth');
    expect(healthGet?.responses['200']).toMatchObject({
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/HealthResponseDto' },
        },
      },
    });
    expect(healthGet?.responses['503']).toMatchObject({
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/HealthResponseDto' },
        },
      },
    });
  });

  it('defines HealthResponseDto with status, database, and timestamp properties', () => {
    const schema = doc.components?.schemas?.HealthResponseDto;
    expect(schema).toBeDefined();
    expect(
      schema && 'properties' in schema
        ? Object.keys(schema.properties ?? {})
        : [],
    ).toEqual(expect.arrayContaining(['status', 'database', 'timestamp']));
  });

  it('documents auth lifecycle routes and CurrentUserResponseDto / LogoutResponseDto schemas', () => {
    expect(doc.paths['/auth/google']?.get?.operationId).toBe('startGoogleAuth');
    expect(doc.paths['/auth/google/callback']?.get?.operationId).toBe(
      'handleGoogleAuthCallback',
    );

    const authMeGet = doc.paths['/auth/me']?.get;
    expect(authMeGet?.operationId).toBe('getCurrentUser');
    expect(authMeGet?.responses['200']).toMatchObject({
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/CurrentUserResponseDto' },
        },
      },
    });
    expect(authMeGet?.responses['401']).toBeDefined();

    const authRefreshPost = doc.paths['/auth/refresh']?.post;
    expect(authRefreshPost?.operationId).toBe('refreshAuthSession');
    expect(authRefreshPost?.responses['200']).toMatchObject({
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/CurrentUserResponseDto' },
        },
      },
    });
    expect(authRefreshPost?.responses['401']).toBeDefined();

    const authLogoutPost = doc.paths['/auth/logout']?.post;
    expect(authLogoutPost?.operationId).toBe('logout');
    expect(authLogoutPost?.responses['200']).toMatchObject({
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/LogoutResponseDto' },
        },
      },
    });

    const userSchema = doc.components?.schemas?.CurrentUserResponseDto;
    expect(userSchema).toBeDefined();
    expect(
      userSchema && 'properties' in userSchema
        ? Object.keys(userSchema.properties ?? {})
        : [],
    ).toEqual(
      expect.arrayContaining([
        'id',
        'email',
        'displayName',
        'avatarUrl',
        'role',
        'onboardingCompleted',
        'teacherApplicationStatus',
      ]),
    );
    expect(doc.components?.schemas?.LogoutResponseDto).toBeDefined();
  });

  it('documents catalog, onboarding, student home, and device-limit routes and DTOs', () => {
    expect(doc.paths['/catalog/grades']?.get?.operationId).toBe(
      'getAcademicCatalog',
    );
    expect(doc.paths['/onboarding/student']?.post?.operationId).toBe(
      'completeStudentOnboarding',
    );
    expect(doc.paths['/onboarding/teacher']?.post?.operationId).toBe(
      'selectTeacherOnboarding',
    );
    expect(doc.paths['/student/home']?.get?.operationId).toBe('getStudentHome');
    expect(doc.paths['/auth/device-limit']?.get?.operationId).toBe(
      'getDeviceLimitStatus',
    );
    expect(doc.paths['/auth/device-limit/self-remove']?.post?.operationId).toBe(
      'selfRemoveBlockedDevice',
    );
    expect(doc.paths['/devices']?.get?.operationId).toBe(
      'listRegisteredDevices',
    );
    expect(doc.paths['/devices/{deviceId}']?.delete?.operationId).toBe(
      'removeRegisteredDevice',
    );
    expect(
      doc.paths['/auth/google/callback']?.get?.responses['403'],
    ).toBeDefined();

    expect(doc.components?.schemas?.AcademicCatalogResponseDto).toBeDefined();
    expect(doc.components?.schemas?.CompleteStudentOnboardingDto).toBeDefined();
    expect(doc.components?.schemas?.StudentHomeResponseDto).toBeDefined();
    expect(doc.components?.schemas?.TeacherOnboardingResponseDto).toBeDefined();
    expect(doc.components?.schemas?.DeviceListResponseDto).toBeDefined();
    expect(
      doc.components?.schemas?.DeviceLimitBlockedResponseDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.SelfRemoveDeviceResponseDto).toBeDefined();
  });

  it('documents public Grade-Track subjects route and Admin catalog CRUD routes and DTOs', () => {
    expect(
      doc.paths['/catalog/grades/{gradeId}/tracks/{trackId}/subjects']?.get
        ?.operationId,
    ).toBe('getGradeTrackSubjects');
    expect(doc.paths['/admin/catalog/grades']?.get?.operationId).toBe(
      'listAdminGrades',
    );
    expect(doc.paths['/admin/catalog/grades']?.post?.operationId).toBe(
      'createGrade',
    );
    expect(
      doc.paths['/admin/catalog/grades/{gradeId}']?.patch?.operationId,
    ).toBe('updateGrade');
    expect(
      doc.paths['/admin/catalog/grades/{gradeId}']?.delete?.operationId,
    ).toBe('deleteGrade');
    expect(doc.paths['/admin/catalog/tracks']?.get?.operationId).toBe(
      'listAdminTracks',
    );
    expect(doc.paths['/admin/catalog/tracks']?.post?.operationId).toBe(
      'createTrack',
    );
    expect(
      doc.paths['/admin/catalog/tracks/{trackId}']?.patch?.operationId,
    ).toBe('updateTrack');
    expect(
      doc.paths['/admin/catalog/tracks/{trackId}']?.delete?.operationId,
    ).toBe('deleteTrack');
    expect(
      doc.paths['/admin/catalog/grades/{gradeId}/tracks']?.post?.operationId,
    ).toBe('associateTrackWithGrade');
    expect(
      doc.paths['/admin/catalog/grades/{gradeId}/tracks/{trackId}']?.delete
        ?.operationId,
    ).toBe('disassociateTrackFromGrade');
    expect(doc.paths['/admin/catalog/subjects']?.get?.operationId).toBe(
      'listAdminSubjects',
    );
    expect(doc.paths['/admin/catalog/subjects']?.post?.operationId).toBe(
      'createSubject',
    );
    expect(
      doc.paths['/admin/catalog/subjects/{subjectId}']?.patch?.operationId,
    ).toBe('updateSubject');
    expect(
      doc.paths['/admin/catalog/subjects/{subjectId}']?.delete?.operationId,
    ).toBe('deleteSubject');
    expect(
      doc.paths['/admin/catalog/subject-offerings']?.get?.operationId,
    ).toBe('listAdminSubjectOfferings');
    expect(
      doc.paths['/admin/catalog/subject-offerings']?.post?.operationId,
    ).toBe('createSubjectOffering');
    expect(
      doc.paths['/admin/catalog/subject-offerings/{offeringId}']?.patch
        ?.operationId,
    ).toBe('updateSubjectOffering');
    expect(
      doc.paths['/admin/catalog/subject-offerings/{offeringId}']?.delete
        ?.operationId,
    ).toBe('deleteSubjectOffering');

    expect(
      doc.components?.schemas?.GradeTrackSubjectsResponseDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.AdminGradesResponseDto).toBeDefined();
    expect(doc.components?.schemas?.AdminTracksResponseDto).toBeDefined();
    expect(doc.components?.schemas?.AdminSubjectsResponseDto).toBeDefined();
    expect(
      doc.components?.schemas?.AdminSubjectOfferingsResponseDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.CreateGradeDto).toBeDefined();
    expect(doc.components?.schemas?.UpdateGradeDto).toBeDefined();
    expect(doc.components?.schemas?.CreateTrackDto).toBeDefined();
    expect(doc.components?.schemas?.UpdateTrackDto).toBeDefined();
    expect(doc.components?.schemas?.AssociateGradeTrackDto).toBeDefined();
    expect(doc.components?.schemas?.CreateSubjectDto).toBeDefined();
    expect(doc.components?.schemas?.UpdateSubjectDto).toBeDefined();
    expect(doc.components?.schemas?.CreateSubjectOfferingDto).toBeDefined();
    expect(doc.components?.schemas?.UpdateSubjectOfferingDto).toBeDefined();
    expect(doc.components?.schemas?.CatalogDeleteResponseDto).toBeDefined();
    expect(doc.components?.schemas?.GradeTrackDeleteResponseDto).toBeDefined();
  });

  it('documents public teaching-options route and Teacher Application lifecycle & private evidence routes and DTOs', () => {
    expect(doc.paths['/catalog/teaching-options']?.get?.operationId).toBe(
      'getTeachingCatalog',
    );
    expect(doc.paths['/teacher/application']?.get?.operationId).toBe(
      'getMyTeacherApplication',
    );
    expect(doc.paths['/teacher/application']?.put?.operationId).toBe(
      'saveTeacherApplicationDraft',
    );
    expect(doc.paths['/teacher/application/submit']?.post?.operationId).toBe(
      'submitTeacherApplication',
    );
    expect(
      doc.paths['/teacher/application/national-id']?.put?.operationId,
    ).toBe('uploadTeacherApplicationNationalId');
    expect(
      doc.paths['/teacher/application/national-id']?.delete?.operationId,
    ).toBe('removeTeacherApplicationNationalId');
    expect(
      doc.paths['/teacher/application/national-id']?.get?.operationId,
    ).toBe('downloadMyTeacherApplicationNationalId');
    expect(
      doc.paths['/teacher/applications/{applicationId}']?.get?.operationId,
    ).toBe('getTeacherApplicationById');
    expect(
      doc.paths['/teacher/applications/{applicationId}/national-id']?.get
        ?.operationId,
    ).toBe('downloadTeacherApplicationNationalIdById');

    expect(doc.components?.schemas?.TeachingCatalogResponseDto).toBeDefined();
    expect(
      doc.components?.schemas?.SaveTeacherApplicationDraftDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.MyTeacherApplicationResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.TeacherApplicationResponseDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.NationalIdDocumentSummaryDto).toBeDefined();
    expect(
      doc.components?.schemas?.TeacherApplicationSelectionItemDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.TeacherApplicationDto).toBeDefined();
  });

  it('documents Teacher Application return-to-draft, Admin review, and Teacher Dashboard routes and DTOs', () => {
    expect(
      doc.paths['/teacher/application/return-to-draft']?.post?.operationId,
    ).toBe('returnTeacherApplicationToDraft');
    expect(doc.paths['/teacher/dashboard']?.get?.operationId).toBe(
      'getTeacherDashboard',
    );
    expect(doc.paths['/admin/teacher-applications']?.get?.operationId).toBe(
      'listAdminTeacherApplications',
    );
    expect(
      doc.paths['/admin/teacher-applications/{applicationId}']?.get
        ?.operationId,
    ).toBe('getAdminTeacherApplication');
    expect(
      doc.paths['/admin/teacher-applications/{applicationId}/national-id']?.get
        ?.operationId,
    ).toBe('downloadAdminTeacherApplicationNationalId');
    expect(
      doc.paths['/admin/teacher-applications/{applicationId}/approve']?.post
        ?.operationId,
    ).toBe('approveTeacherApplication');
    expect(
      doc.paths['/admin/teacher-applications/{applicationId}/reject']?.post
        ?.operationId,
    ).toBe('rejectTeacherApplication');

    expect(doc.components?.schemas?.TeachingPermissionItemDto).toBeDefined();
    expect(doc.components?.schemas?.ApproveTeacherApplicationDto).toBeDefined();
    expect(doc.components?.schemas?.RejectTeacherApplicationDto).toBeDefined();
    expect(
      doc.components?.schemas?.AdminTeacherApplicationApplicantDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.AdminTeacherApplicationReviewerDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.AdminTeacherApplicationSummaryDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.AdminTeacherApplicationCountsDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.AdminTeacherApplicationListResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.AdminTeacherApplicationDetailDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.AdminTeacherApplicationDetailResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.TeacherDashboardApplicationSummaryDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.TeacherDashboardResponseDto).toBeDefined();
  });

  it('documents Admin Teaching Permissions management routes and DTOs', () => {
    expect(doc.paths['/admin/teachers']?.get?.operationId).toBe(
      'listAdminApprovedTeachers',
    );
    expect(
      doc.paths['/admin/teachers/{teacherId}/permissions']?.get?.operationId,
    ).toBe('getAdminTeacherPermissions');
    expect(
      doc.paths['/admin/teachers/{teacherId}/permissions']?.post?.operationId,
    ).toBe('grantTeachingPermission');
    expect(
      doc.paths['/admin/teachers/{teacherId}/permissions/{permissionId}']
        ?.delete?.operationId,
    ).toBe('revokeTeachingPermission');

    expect(doc.components?.schemas?.GrantTeachingPermissionDto).toBeDefined();
    expect(
      doc.components?.schemas?.AdminApprovedTeacherSummaryDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.AdminApprovedTeacherListResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.AdminTeacherPermissionsResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.GrantTeachingPermissionResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.RevokeTeachingPermissionResponseDto,
    ).toBeDefined();
  });

  it('documents Teacher Course draft management routes and DTOs', () => {
    expect(doc.paths['/teacher/courses']?.get?.operationId).toBe(
      'listTeacherCourses',
    );
    expect(doc.paths['/teacher/courses']?.post?.operationId).toBe(
      'createTeacherCourse',
    );
    expect(doc.paths['/teacher/courses/{courseId}']?.get?.operationId).toBe(
      'getTeacherCourse',
    );
    expect(doc.paths['/teacher/courses/{courseId}']?.patch?.operationId).toBe(
      'updateTeacherCourse',
    );

    expect(
      doc.components?.schemas?.PermittedSubjectOfferingItemDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.TeacherCourseDto).toBeDefined();
    expect(doc.components?.schemas?.CreateCourseDraftDto).toBeDefined();
    expect(doc.components?.schemas?.UpdateCourseDraftDto).toBeDefined();
    expect(doc.components?.schemas?.TeacherCoursesResponseDto).toBeDefined();
    expect(
      doc.components?.schemas?.TeacherCourseDetailResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.TeacherCourseMutationResponseDto,
    ).toBeDefined();

    const detailSchema =
      doc.components?.schemas?.TeacherCourseDetailResponseDto;
    expect(
      detailSchema && 'properties' in detailSchema
        ? Object.keys(detailSchema.properties ?? {})
        : [],
    ).toEqual(
      expect.arrayContaining([
        'course',
        'permittedOfferings',
        'sections',
        'minLecturePricePiasters',
      ]),
    );
  });

  it('documents Teacher Course outline (Section & Lecture) routes and DTOs', () => {
    expect(
      doc.paths['/teacher/courses/{courseId}/sections']?.post?.operationId,
    ).toBe('createCourseSection');
    expect(
      doc.paths['/teacher/courses/{courseId}/sections/reorder']?.put
        ?.operationId,
    ).toBe('reorderCourseSections');
    expect(
      doc.paths['/teacher/courses/{courseId}/sections/{sectionId}']?.patch
        ?.operationId,
    ).toBe('updateCourseSection');
    expect(
      doc.paths['/teacher/courses/{courseId}/sections/{sectionId}/lectures']
        ?.post?.operationId,
    ).toBe('createSectionLecture');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/reorder'
      ]?.put?.operationId,
    ).toBe('reorderSectionLectures');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}'
      ]?.patch?.operationId,
    ).toBe('updateSectionLecture');

    expect(doc.components?.schemas?.CourseLectureDto).toBeDefined();
    expect(doc.components?.schemas?.CourseSectionDto).toBeDefined();
    expect(doc.components?.schemas?.CreateCourseSectionDto).toBeDefined();
    expect(doc.components?.schemas?.UpdateCourseSectionDto).toBeDefined();
    expect(doc.components?.schemas?.ReorderCourseSectionsDto).toBeDefined();
    expect(doc.components?.schemas?.CreateSectionLectureDto).toBeDefined();
    expect(doc.components?.schemas?.UpdateSectionLectureDto).toBeDefined();
    expect(doc.components?.schemas?.ReorderSectionLecturesDto).toBeDefined();
    expect(
      doc.components?.schemas?.CourseSectionMutationResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.CourseLectureMutationResponseDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.CourseOutlineResponseDto).toBeDefined();
  });

  it('documents Teacher Lecture Video upload, recovery, reorder, playback, and Bunny webhook routes and DTOs', () => {
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/videos'
      ]?.post?.operationId,
    ).toBe('createLectureVideoItem');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/reorder'
      ]?.put?.operationId,
    ).toBe('reorderLectureItems');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/upload-complete'
      ]?.post?.operationId,
    ).toBe('completeLectureVideoUpload');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/upload-failed'
      ]?.post?.operationId,
    ).toBe('failLectureVideoUpload');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/retry'
      ]?.post?.operationId,
    ).toBe('retryLectureVideoUpload');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/sync'
      ]?.post?.operationId,
    ).toBe('syncLectureVideoStatus');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/video/playback'
      ]?.post?.operationId,
    ).toBe('authorizeTeacherVideoPlayback');
    expect(doc.paths['/webhooks/bunny/stream']?.post?.operationId).toBe(
      'handleBunnyStreamWebhook',
    );

    expect(doc.components?.schemas?.LectureVideoDto).toBeDefined();
    expect(doc.components?.schemas?.CourseLectureItemDto).toBeDefined();
    expect(
      doc.components?.schemas?.BunnyDirectUploadAuthorizationDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.CreateLectureVideoItemDto).toBeDefined();
    expect(
      doc.components?.schemas?.ReportLectureVideoUploadFailureDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.RetryLectureVideoUploadDto).toBeDefined();
    expect(doc.components?.schemas?.ReorderLectureItemsDto).toBeDefined();
    expect(
      doc.components?.schemas?.LectureVideoUploadResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.LectureItemMutationResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.TeacherVideoPlaybackResponseDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.BunnyStreamWebhookPayloadDto).toBeDefined();
    expect(
      doc.components?.schemas?.BunnyStreamWebhookResponseDto,
    ).toBeDefined();

    const lectureSchema = doc.components?.schemas?.CourseLectureDto;
    expect(lectureSchema).toBeDefined();
    expect(
      lectureSchema && 'properties' in lectureSchema
        ? lectureSchema.properties?.items
        : undefined,
    ).toEqual({
      type: 'array',
      items: { $ref: '#/components/schemas/CourseLectureItemDto' },
    });
  });

  it('documents Teacher Lecture PDF Attachment upload, completion, failure, retry, and signed access routes and DTOs', () => {
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/attachments'
      ]?.post?.operationId,
    ).toBe('createLectureAttachmentItem');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/attachment/upload-complete'
      ]?.post?.operationId,
    ).toBe('completeLectureAttachmentUpload');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/attachment/upload-failed'
      ]?.post?.operationId,
    ).toBe('failLectureAttachmentUpload');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/attachment/retry'
      ]?.post?.operationId,
    ).toBe('retryLectureAttachmentUpload');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/attachment/access'
      ]?.post?.operationId,
    ).toBe('authorizeTeacherAttachmentAccess');

    expect(doc.components?.schemas?.LectureAttachmentDto).toBeDefined();
    expect(
      doc.components?.schemas?.BunnyStorageDirectUploadAuthorizationDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.CreateLectureAttachmentItemDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.AttachmentUploadAttemptDto).toBeDefined();
    expect(
      doc.components?.schemas?.RetryLectureAttachmentUploadDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.LectureAttachmentUploadResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.TeacherAttachmentAccessResponseDto,
    ).toBeDefined();

    const itemSchema = doc.components?.schemas?.CourseLectureItemDto;
    expect(itemSchema).toBeDefined();
    expect(
      itemSchema && 'properties' in itemSchema
        ? itemSchema.properties?.attachment
        : undefined,
    ).toEqual({
      type: 'object',
      allOf: [{ $ref: '#/components/schemas/LectureAttachmentDto' }],
      nullable: true,
    });
  });

  it('documents Teacher Lecture Quiz creation, retrieval, and update routes and DTOs', () => {
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/quizzes'
      ]?.post?.operationId,
    ).toBe('createLectureQuizItem');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/quiz'
      ]?.get?.operationId,
    ).toBe('getTeacherLectureQuiz');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/items/{itemId}/quiz'
      ]?.put?.operationId,
    ).toBe('updateLectureQuizItem');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/quiz-images'
      ]?.post?.operationId,
    ).toBe('createLectureQuizImageUpload');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/quiz-images/{imageId}/upload-complete'
      ]?.post?.operationId,
    ).toBe('completeLectureQuizImageUpload');
    expect(
      doc.paths[
        '/teacher/courses/{courseId}/sections/{sectionId}/lectures/{lectureId}/quiz-images/{imageId}/upload-failed'
      ]?.post?.operationId,
    ).toBe('failLectureQuizImageUpload');

    expect(doc.components?.schemas?.LectureQuizSummaryDto).toBeDefined();
    expect(doc.components?.schemas?.QuizImageAssetDto).toBeDefined();
    expect(doc.components?.schemas?.QuizImageUploadSummaryDto).toBeDefined();
    expect(
      doc.components?.schemas?.CreateLectureQuizImageUploadDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.QuizImageUploadAttemptDto).toBeDefined();
    expect(
      doc.components?.schemas?.LectureQuizImageUploadResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.LectureQuizImageCompleteResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.LectureQuizImageFailResponseDto,
    ).toBeDefined();
    expect(doc.components?.schemas?.SaveQuizOptionDto).toBeDefined();
    expect(doc.components?.schemas?.SaveQuizQuestionDto).toBeDefined();
    expect(doc.components?.schemas?.SaveLectureQuizItemDto).toBeDefined();
    expect(doc.components?.schemas?.QuizOptionDto).toBeDefined();
    expect(doc.components?.schemas?.QuizQuestionDto).toBeDefined();
    expect(doc.components?.schemas?.LectureQuizDetailDto).toBeDefined();
    expect(
      doc.components?.schemas?.TeacherLectureQuizDetailResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.TeacherLectureQuizMutationResponseDto,
    ).toBeDefined();

    const questionSchema = doc.components?.schemas?.QuizQuestionDto;
    expect(
      questionSchema && 'properties' in questionSchema
        ? questionSchema.properties?.image
        : undefined,
    ).toEqual({
      type: 'object',
      allOf: [{ $ref: '#/components/schemas/QuizImageAssetDto' }],
      nullable: true,
    });

    const optionSchema = doc.components?.schemas?.QuizOptionDto;
    expect(
      optionSchema && 'properties' in optionSchema
        ? optionSchema.properties?.image
        : undefined,
    ).toEqual({
      type: 'object',
      allOf: [{ $ref: '#/components/schemas/QuizImageAssetDto' }],
      nullable: true,
    });

    const itemSchema = doc.components?.schemas?.CourseLectureItemDto;
    expect(
      itemSchema && 'properties' in itemSchema
        ? itemSchema.properties?.quiz
        : undefined,
    ).toEqual({
      type: 'object',
      allOf: [{ $ref: '#/components/schemas/LectureQuizSummaryDto' }],
      nullable: true,
    });
  });

  it('documents Teacher Course moderation, Admin Course moderation, and Public Course routes and DTOs', () => {
    expect(
      doc.paths['/teacher/courses/{courseId}/submit']?.post?.operationId,
    ).toBe('submitTeacherCourse');
    expect(
      doc.paths['/teacher/courses/{courseId}/return-to-draft']?.post
        ?.operationId,
    ).toBe('returnTeacherCourseToDraft');
    expect(
      doc.paths['/teacher/courses/{courseId}/unpublish']?.post?.operationId,
    ).toBe('unpublishTeacherCourse');
    expect(
      doc.paths['/teacher/courses/{courseId}/republish']?.post?.operationId,
    ).toBe('republishTeacherCourse');

    expect(doc.paths['/admin/courses']?.get?.operationId).toBe(
      'listAdminCourses',
    );
    expect(doc.paths['/admin/courses/{courseId}']?.get?.operationId).toBe(
      'getAdminCourse',
    );
    expect(
      doc.paths['/admin/courses/{courseId}/approve']?.post?.operationId,
    ).toBe('approveAdminCourse');
    expect(
      doc.paths['/admin/courses/{courseId}/reject']?.post?.operationId,
    ).toBe('rejectAdminCourse');
    expect(
      doc.paths['/admin/courses/{courseId}/unpublish']?.post?.operationId,
    ).toBe('unpublishAdminCourse');
    expect(
      doc.paths['/admin/courses/{courseId}/republish']?.post?.operationId,
    ).toBe('republishAdminCourse');
    expect(
      doc.paths['/admin/courses/{courseId}/lectures/{lectureId}/unpublish']
        ?.post?.operationId,
    ).toBe('unpublishAdminCourseLecture');
    expect(
      doc.paths['/admin/courses/{courseId}/lectures/{lectureId}/republish']
        ?.post?.operationId,
    ).toBe('republishAdminCourseLecture');

    expect(doc.paths['/courses/{courseId}']?.get?.operationId).toBe(
      'getPublicCourse',
    );
    expect(
      doc.paths['/courses/{courseId}/lectures/{lectureId}']?.get?.operationId,
    ).toBe('getPublicCourseLecture');

    expect(doc.components?.schemas?.RejectCourseDto).toBeDefined();
    expect(doc.components?.schemas?.AdminUnpublishReasonDto).toBeDefined();
    expect(doc.components?.schemas?.AdminCourseListResponseDto).toBeDefined();
    expect(doc.components?.schemas?.AdminCourseDetailResponseDto).toBeDefined();
    expect(
      doc.components?.schemas?.PublicCourseDetailResponseDto,
    ).toBeDefined();
    expect(
      doc.components?.schemas?.PublicCourseLectureDetailResponseDto,
    ).toBeDefined();
  });

  it('documents Admin Refund policy and Purchase Refund eligibility routes and DTOs', () => {
    expect(doc.paths['/admin/refunds/policy']?.get?.operationId).toBe(
      'getRefundPolicySettings',
    );
    expect(doc.paths['/admin/refunds/policy']?.put?.operationId).toBe(
      'updateRefundPolicySettings',
    );
    expect(doc.paths['/admin/refunds/eligibility']?.get?.operationId).toBe(
      'checkPurchaseRefundEligibility',
    );

    expect(doc.components?.schemas?.RefundPolicySettingsDto).toBeDefined();
    expect(doc.components?.schemas?.UpdateRefundPolicyDto).toBeDefined();
    expect(doc.components?.schemas?.RefundPurchaseSummaryDto).toBeDefined();
    expect(doc.components?.schemas?.RefundStudentSummaryDto).toBeDefined();
    expect(doc.components?.schemas?.RefundTeacherSummaryDto).toBeDefined();
    expect(doc.components?.schemas?.RefundTargetSummaryDto).toBeDefined();
    expect(doc.components?.schemas?.RefundEligibilityPolicyDto).toBeDefined();
    expect(doc.components?.schemas?.RefundWatchCoverageDto).toBeDefined();
    expect(doc.components?.schemas?.RefundEligibilityResponseDto).toBeDefined();
  });

  it('serializes deterministically with sorted keys and a trailing newline', async () => {
    const first = serializeOpenApiDocument(doc);
    const second = serializeOpenApiDocument(await generateOpenApiDocument());
    expect(first).toBe(second);
    expect(first.endsWith('\n')).toBe(true);
    expect(() => JSON.parse(first) as unknown).not.toThrow();
  });

  it('matches the committed apps/api/openapi.json artifact', () => {
    const committedPath = resolve(__dirname, '..', '..', 'openapi.json');
    const committed = readFileSync(committedPath, 'utf8');
    expect(serializeOpenApiDocument(doc)).toBe(committed);
  });
});

describe('shouldExposeOpenApi', () => {
  it('exposes OpenAPI docs when NODE_ENV is unset, development, or test', () => {
    expect(shouldExposeOpenApi({})).toBe(true);
    expect(shouldExposeOpenApi({ NODE_ENV: 'development' })).toBe(true);
    expect(shouldExposeOpenApi({ NODE_ENV: 'test' })).toBe(true);
  });

  it('hides OpenAPI docs in production by default', () => {
    expect(shouldExposeOpenApi({ NODE_ENV: 'production' })).toBe(false);
  });

  it('exposes OpenAPI docs in production when ENABLE_OPENAPI_DOCS=true', () => {
    expect(
      shouldExposeOpenApi({
        NODE_ENV: 'production',
        ENABLE_OPENAPI_DOCS: 'true',
      }),
    ).toBe(true);
  });
});
