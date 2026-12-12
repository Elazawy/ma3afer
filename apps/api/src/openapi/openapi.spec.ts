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
