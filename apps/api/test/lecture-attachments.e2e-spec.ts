import { createHash } from 'node:crypto';
import {
  ServiceUnavailableException,
  type INestApplication,
} from '@nestjs/common';
import {
  COURSE_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  LECTURE_ATTACHMENT_ERROR_CODES,
  LECTURE_VIDEO_ERROR_CODES,
  MAX_ATTACHMENT_FILE_SIZE_BYTES,
  courseOutlineResponseSchema,
  lectureAttachmentUploadResponseSchema,
  lectureItemMutationResponseSchema,
  lectureVideoUploadResponseSchema,
  teacherAttachmentAccessResponseSchema,
  teacherCourseDetailResponseSchema,
} from '@ma3afer/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { GRADE_IDS, TRACK_IDS } from '../src/catalog/academic-catalog.seed';
import { CourseStatus } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  FakeClock,
  FakeGoogleOAuthClient,
  completeGoogleSignInFlow,
} from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeBunnyStorageClient } from './helpers/fake-bunny-storage.client';
import { FakeBunnyStreamClient } from './helpers/fake-bunny-stream.client';
import { FakePrivateEvidenceStorage } from './helpers/fake-private-evidence-storage';
import { resetTestDatabase } from './helpers/test-database';

function checksum(bytes: Buffer) {
  return createHash('sha256').update(bytes).digest('base64');
}
const SAMPLE_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);
const SAMPLE_PDF_BYTES = Buffer.from(
  '%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n',
  'utf8',
);
const SAMPLE_PDF_BYTES_2 = Buffer.from(
  '%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n%%EOF\n',
  'utf8',
);
const SAMPLE_VIDEO_BYTES = Buffer.from('FAKE_MP4_STREAM_BYTES_FOR_TESTING');
const PLACEHOLDER_UUID = '70000000-0000-4000-8000-000000000099';

describe('Teacher Lecture PDF Attachment Upload, Ordering, Recovery & Access Checks (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;
  let fakeEvidenceStorage: FakePrivateEvidenceStorage;
  let fakeBunnyStorage: FakeBunnyStorageClient;
  let fakeBunnyStream: FakeBunnyStreamClient;

  beforeAll(async () => {
    fakeClock = new FakeClock(new Date('2026-12-14T10:00:00.000Z'));
    fakeGoogle = new FakeGoogleOAuthClient();
    fakeEvidenceStorage = new FakePrivateEvidenceStorage();
    fakeBunnyStorage = new FakeBunnyStorageClient();
    fakeBunnyStream = new FakeBunnyStreamClient();
    app = await createTestApp({
      clock: fakeClock,
      googleOAuthClient: fakeGoogle,
      privateEvidenceStorage: fakeEvidenceStorage,
      bunnyStorageClient: fakeBunnyStorage,
      bunnyStreamClient: fakeBunnyStream,
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    fakeGoogle.profilesByCode.clear();
    fakeEvidenceStorage.clear();
    fakeBunnyStorage.clear();
    fakeBunnyStream.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  async function signInAsAdmin(
    suffix = '1',
  ): Promise<{ accessCookie: string; userId: string }> {
    const email = `admin-att-${suffix}@mo3afer.com`;
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `admin-att-code-${suffix}`,
      {
        providerId: `admin-att-sub-${suffix}`,
        email,
        emailVerified: true,
        displayName: `مسؤول ${suffix}`,
        avatarUrl: null,
      },
    );
    await promoteUserToAdmin(prisma, email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    return {
      accessCookie: login.accessCookie.value,
      userId: user.id,
    };
  }

  async function seedCatalogAndOutline() {
    const admin = await signInAsAdmin('catalog');
    const subjectRes = await request(app.getHttpServer())
      .post('/admin/catalog/subjects')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({ nameAr: 'الكيمياء', slug: 'chemistry-att' })
      .expect(201);
    const subjectId = (subjectRes.body as { id: string }).id;

    const offeringRes = await request(app.getHttpServer())
      .post('/admin/catalog/subject-offerings')
      .set('Cookie', [`ma3afer_access=${admin.accessCookie}`])
      .send({
        subjectId,
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
      })
      .expect(201);
    const offeringId = (offeringRes.body as { id: string }).id;

    return { admin, subjectId, offeringId };
  }

  async function approveTeacher(params: {
    adminCookie: string;
    code: string;
    sub: string;
    email: string;
    displayName: string;
    selections: Array<{ subjectId: string; gradeId: string }>;
  }): Promise<{ accessCookie: string; userId: string }> {
    const login = await completeGoogleSignInFlow(app, fakeGoogle, params.code, {
      providerId: params.sub,
      email: params.email,
      emailVerified: true,
      displayName: params.displayName,
      avatarUrl: null,
    });

    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);

    await request(app.getHttpServer())
      .put('/teacher/application')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        phone: '01012345678',
        yearsOfExperience: 7,
        sampleVideoUrl: 'https://www.youtube.com/watch?v=demo19',
        requestedSelections: params.selections,
      })
      .expect(200);

    await request(app.getHttpServer())
      .put('/teacher/application/national-id')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .set('Content-Type', 'image/png')
      .set('X-File-Name', 'teacher-id.png')
      .send(SAMPLE_PNG_BYTES)
      .expect(200);

    const submitRes = await request(app.getHttpServer())
      .post('/teacher/application/submit')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);

    const applicationId = (submitRes.body as { application: { id: string } })
      .application.id;

    await request(app.getHttpServer())
      .post(`/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [`ma3afer_access=${params.adminCookie}`])
      .send({
        phoneVerified: true,
        permissions: params.selections,
      })
      .expect(200);

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: params.email },
    });
    return { accessCookie: login.accessCookie.value, userId: user.id };
  }

  async function signInAsOnboardedStudent(): Promise<{ accessCookie: string }> {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'student-att-1',
      {
        providerId: 'student-att-sub-1',
        email: 'student-att-1@mo3afer.com',
        emailVerified: true,
        displayName: 'طالب تجريبي',
        avatarUrl: null,
      },
    );

    await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .send({
        fullNameAr: 'طالب تجريبي كامل',
        phone: '01022334455',
        parentPhone: '01122334455',
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.SCIENTIFIC_SCIENCES,
        governorate: 'CAIRO',
      })
      .expect(201);

    return { accessCookie: login.accessCookie.value };
  }

  async function signInAsUnapprovedTeacher(): Promise<{
    accessCookie: string;
  }> {
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'unapproved-teacher-att-1',
      {
        providerId: 'unapproved-teacher-att-sub-1',
        email: 'unapproved-teacher-att-1@mo3afer.com',
        emailVerified: true,
        displayName: 'معلم غير معتمد',
        avatarUrl: null,
      },
    );

    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${login.accessCookie.value}`])
      .expect(200);

    return { accessCookie: login.accessCookie.value };
  }

  async function createCourseWithLecture(params: {
    teacherCookie: string;
    offeringId: string;
    isFree?: boolean;
    pricePiasters?: number | null;
  }) {
    const courseRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({
        subjectOfferingId: params.offeringId,
        academicYear: '2026/2027',
        title: 'كورس الكيمياء العضوية',
      })
      .expect(201);
    const courseId = (courseRes.body as { course: { id: string } }).course.id;

    const sectionRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({ title: 'الباب الأول: العناصر الانتقالية' })
      .expect(201);
    const sectionId = (sectionRes.body as { section: { id: string } }).section
      .id;

    const lectureRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections/${sectionId}/lectures`)
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({
        title: 'المحاضرة الأولى: الخصائص العامة',
        isFree: params.isFree ?? false,
        pricePiasters: params.isFree ? null : (params.pricePiasters ?? 3500),
      })
      .expect(201);
    const lectureId = (lectureRes.body as { lecture: { id: string } }).lecture
      .id;

    return { courseId, sectionId, lectureId };
  }

  it('issues scoped direct upload authorization without API carrying bytes, verifies via HEAD, and opens saved PDF Attachment via signed URL for owner', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-att-1',
      sub: 'owner-att-sub-1',
      email: 'owner-att-1@mo3afer.com',
      displayName: 'أستاذ حسام',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
      isFree: false,
      pricePiasters: 3500,
    });

    const createRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: '  ملزمة   الباب   الأول  ',
        fileName: '  chapter-1-notes.pdf  ',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
        clientUploadId: 'pdf-create-attempt-01',
      })
      .expect(201);

    expect(createRes.headers['cache-control']).toBe('private, no-store');
    const created = lectureAttachmentUploadResponseSchema.parse(createRes.body);
    expect(created.item.type).toBe('ATTACHMENT');
    expect(created.item.title).toBe('ملزمة الباب الأول');
    expect(created.item.sortOrder).toBe(1);
    expect(created.item.video).toBeNull();
    expect(created.item.attachment).toMatchObject({
      status: 'UPLOADING',
      fileName: 'chapter-1-notes.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
      failureCode: null,
      uploadedAt: null,
    });
    expect(created.upload.provider).toBe('BUNNY_STORAGE');
    expect(created.upload.method).toBe('PUT');
    expect(created.upload.headers).toEqual({
      'x-amz-checksum-sha256': checksum(SAMPLE_PDF_BYTES),
      'Content-Type': 'application/pdf',
    });
    expect(created.upload.maxSizeBytes).toBe(MAX_ATTACHMENT_FILE_SIZE_BYTES);
    expect(JSON.stringify(created)).not.toContain('storageKey');
    expect(JSON.stringify(created)).not.toContain('cdnTokenAuthKey');

    // No file bytes were transmitted to or stored by the API during initiation.
    expect(fakeBunnyStorage.objects.size).toBe(0);

    // Reject tampered signature, wrong Content-Type, and wrong HTTP method at fake Bunny Storage boundary.
    const uploadNow = new Date('2026-12-14T10:00:00.000Z');
    const tamperedAuth = {
      ...created.upload,
      uploadUrl: created.upload.uploadUrl.replace(
        /X-Amz-Signature=[0-9a-f]+/,
        `X-Amz-Signature=${'0'.repeat(64)}`,
      ),
    };
    expect(
      fakeBunnyStorage.simulateBrowserDirectPut(
        tamperedAuth,
        SAMPLE_PDF_BYTES,
        uploadNow,
      ),
    ).toEqual({ status: 403, stored: false });
    expect(
      fakeBunnyStorage.simulateBrowserDirectPut(
        created.upload,
        SAMPLE_PDF_BYTES,
        uploadNow,
        { contentTypeOverride: 'image/png' },
      ),
    ).toEqual({ status: 403, stored: false });
    expect(
      fakeBunnyStorage.simulateBrowserDirectPut(
        created.upload,
        SAMPLE_PDF_BYTES,
        uploadNow,
        { methodOverride: 'POST' },
      ),
    ).toEqual({ status: 403, stored: false });

    // Valid direct browser PUT succeeds in storing the PDF bytes directly in Bunny Storage.
    const putResult = fakeBunnyStorage.simulateBrowserDirectPut(
      created.upload,
      SAMPLE_PDF_BYTES,
      uploadNow,
    );
    expect(putResult).toMatchObject({ status: 200, stored: true });
    expect(fakeBunnyStorage.objects.size).toBe(1);

    // Confirm completion verifies via HEAD and transitions Attachment to READY.
    const completeRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: created.attemptId })
      .expect(200);

    const completed = lectureItemMutationResponseSchema.parse(completeRes.body);
    expect(completed.item.attachment).toMatchObject({
      status: 'READY',
      fileName: 'chapter-1-notes.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
      failureCode: null,
    });
    expect(completed.item.attachment?.uploadedAt).not.toBeNull();
    expect(fakeBunnyStorage.statCallCount).toBe(1);

    // The same PUT cannot replace READY bytes, even if the caller updates the checksum header.
    expect(
      fakeBunnyStorage.simulateBrowserDirectPut(
        created.upload,
        SAMPLE_PDF_BYTES_2,
        uploadNow,
      ).stored,
    ).toBe(false);
    const differentChecksum = {
      ...created.upload,
      headers: {
        ...created.upload.headers,
        'x-amz-checksum-sha256': checksum(SAMPLE_PDF_BYTES_2),
      },
    };
    expect(
      fakeBunnyStorage.simulateBrowserDirectPut(
        differentChecksum,
        SAMPLE_PDF_BYTES_2,
        uploadNow,
      ).status,
    ).toBe(403);

    // Calling upload-complete a second time is idempotent and performs no extra HEAD call.
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: created.attemptId })
      .expect(200);
    expect(fakeBunnyStorage.statCallCount).toBe(1);

    // Reopening the Course returns the saved Attachment in place without leaking storage keys or URLs.
    const detailRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const detail = teacherCourseDetailResponseSchema.parse(detailRes.body);
    const reopenedItems = detail.sections[0]?.lectures[0]?.items ?? [];
    expect(reopenedItems).toHaveLength(1);
    expect(reopenedItems[0]).toMatchObject({
      id: created.item.id,
      type: 'ATTACHMENT',
      title: 'ملزمة الباب الأول',
      sortOrder: 1,
      video: null,
    });
    expect(reopenedItems[0]?.attachment?.status).toBe('READY');
    expect(JSON.stringify(detail)).not.toContain(
      `courses/${courseId}/lectures/${lectureId}/attachments/`,
    );

    // Owner requests signed CDN access URL to open the PDF.
    const accessRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/access`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);

    expect(accessRes.headers['cache-control']).toBe('private, no-store');
    const access = teacherAttachmentAccessResponseSchema.parse(accessRes.body);
    expect(access.provider).toBe('BUNNY_STORAGE');
    expect(access.fileName).toBe('chapter-1-notes.pdf');
    expect(access.fileSizeBytes).toBe(SAMPLE_PDF_BYTES.byteLength);

    const cdnFetch = fakeBunnyStorage.requestCdnUrl(access.url, uploadNow);
    expect(cdnFetch.status).toBe(200);
    expect(cdnFetch.contentType).toBe('application/pdf');
    expect(cdnFetch.body?.equals(SAMPLE_PDF_BYTES)).toBe(true);
  });

  it('retains mixed Video and PDF Attachment position order after reordering and reopening the Lecture', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-att-order',
      sub: 'owner-att-order-sub',
      email: 'owner-att-order@mo3afer.com',
      displayName: 'أستاذ شريف',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
    });

    const videoCreate = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'الشرح المرئي للدرس',
        fileName: 'lesson.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: SAMPLE_VIDEO_BYTES.byteLength,
      })
      .expect(201);
    const videoItem = lectureVideoUploadResponseSchema.parse(
      videoCreate.body,
    ).item;

    const pdf1Create = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'ملزمة الشرح',
        fileName: 'notes.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
      })
      .expect(201);
    const pdf1Parsed = lectureAttachmentUploadResponseSchema.parse(
      pdf1Create.body,
    );
    fakeBunnyStorage.simulateBrowserDirectPut(
      pdf1Parsed.upload,
      SAMPLE_PDF_BYTES,
      new Date('2026-12-14T10:00:00.000Z'),
    );
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${pdf1Parsed.item.id}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: pdf1Parsed.attemptId })
      .expect(200);

    const pdf2Create = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'بوكليت الواجب',
        fileName: 'homework.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES_2),
        fileSizeBytes: SAMPLE_PDF_BYTES_2.byteLength,
      })
      .expect(201);
    const pdf2Parsed = lectureAttachmentUploadResponseSchema.parse(
      pdf2Create.body,
    );
    fakeBunnyStorage.simulateBrowserDirectPut(
      pdf2Parsed.upload,
      SAMPLE_PDF_BYTES_2,
      new Date('2026-12-14T10:00:00.000Z'),
    );
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${pdf2Parsed.item.id}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: pdf2Parsed.attemptId })
      .expect(200);

    // Invalid reorder permutations fail cleanly.
    const invalidReorder = await request(app.getHttpServer())
      .put(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/reorder`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ itemIds: [pdf2Parsed.item.id, videoItem.id] })
      .expect(400);
    expect((invalidReorder.body as { code: string }).code).toBe(
      COURSE_OUTLINE_ERROR_CODES.INVALID_REORDER_IDS,
    );

    // Reorder to [pdf2, video, pdf1]
    const reorderRes = await request(app.getHttpServer())
      .put(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/reorder`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ itemIds: [pdf2Parsed.item.id, videoItem.id, pdf1Parsed.item.id] })
      .expect(200);
    const reordered = courseOutlineResponseSchema.parse(reorderRes.body);
    expect(
      reordered.sections[0]?.lectures[0]?.items.map((item) => ({
        id: item.id,
        type: item.type,
        sortOrder: item.sortOrder,
      })),
    ).toEqual([
      { id: pdf2Parsed.item.id, type: 'ATTACHMENT', sortOrder: 1 },
      { id: videoItem.id, type: 'VIDEO', sortOrder: 2 },
      { id: pdf1Parsed.item.id, type: 'ATTACHMENT', sortOrder: 3 },
    ]);

    // Reopen Course and confirm exact order & ready attachments persist.
    const reopenRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const reopened = teacherCourseDetailResponseSchema.parse(reopenRes.body);
    const reopenedItems = reopened.sections[0]?.lectures[0]?.items ?? [];
    expect(
      reopenedItems.map((item) => ({
        id: item.id,
        type: item.type,
        sortOrder: item.sortOrder,
        title: item.title,
      })),
    ).toEqual([
      {
        id: pdf2Parsed.item.id,
        type: 'ATTACHMENT',
        sortOrder: 1,
        title: 'بوكليت الواجب',
      },
      {
        id: videoItem.id,
        type: 'VIDEO',
        sortOrder: 2,
        title: 'الشرح المرئي للدرس',
      },
      {
        id: pdf1Parsed.item.id,
        type: 'ATTACHMENT',
        sortOrder: 3,
        title: 'ملزمة الشرح',
      },
    ]);
    expect(reopenedItems[0]?.attachment?.status).toBe('READY');
    expect(reopenedItems[2]?.attachment?.status).toBe('READY');
  });

  it('handles unsuccessful direct upload, incomplete completion guard, oversized upload cleanup, fail-closed storage, idempotency, and retry without duplicate Lecture Items', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-att-fail',
      sub: 'owner-att-fail-sub',
      email: 'owner-att-fail@mo3afer.com',
      displayName: 'أستاذ خالد',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
    });

    // Fail-closed 503 leaves zero orphan DB rows.
    fakeBunnyStorage.failNextDirectUploadAuthError =
      new ServiceUnavailableException({
        statusCode: 503,
        code: LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_STORAGE_UNAVAILABLE,
        message: 'storage unavailable',
      });
    const unavailableRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'ملف أثناء انقطاع التخزين',
        fileName: 'unavailable.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
      })
      .expect(503);
    expect((unavailableRes.body as { code: string }).code).toBe(
      LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_STORAGE_UNAVAILABLE,
    );
    expect(await prisma.lectureItem.count({ where: { lectureId } })).toBe(0);

    // Create item with clientUploadId and verify idempotent create reuses exact same item.
    const firstCreateRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'ملزمة المراجعة النهائية',
        fileName: 'final-review.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
        clientUploadId: 'idempotent-pdf-key-01',
      })
      .expect(201);
    const firstCreated = lectureAttachmentUploadResponseSchema.parse(
      firstCreateRes.body,
    );

    const dupCreateRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'ملزمة المراجعة النهائية',
        fileName: 'final-review.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
        clientUploadId: 'idempotent-pdf-key-01',
      })
      .expect(201);
    const dupCreated = lectureAttachmentUploadResponseSchema.parse(
      dupCreateRes.body,
    );
    expect(dupCreated.item.id).toBe(firstCreated.item.id);
    expect(dupCreated.attemptId).toBe(firstCreated.attemptId);
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: firstCreated.item.title,
        fileName: 'final-review.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
        checksumSha256: checksum(SAMPLE_PDF_BYTES_2),
        clientUploadId: 'idempotent-pdf-key-01',
      })
      .expect(409);
    expect(await prisma.lectureItem.count({ where: { lectureId } })).toBe(1);

    // Tampered X-Amz-Credential is rejected by storage even if uploadUrl path matches.
    const tamperedCredentialUrl = new URL(firstCreated.upload.uploadUrl);
    tamperedCredentialUrl.searchParams.set(
      'X-Amz-Credential',
      'wrong-zone/20261214/de/s3/aws4_request',
    );
    expect(
      fakeBunnyStorage.simulateBrowserDirectPut(
        {
          ...firstCreated.upload,
          uploadUrl: tamperedCredentialUrl.toString(),
        },
        SAMPLE_PDF_BYTES,
        new Date('2026-12-14T10:00:30.000Z'),
      ),
    ).toEqual({ status: 403, stored: false });

    // Calling upload-complete before PUT stores anything fails with 409 ATTACHMENT_UPLOAD_INCOMPLETE.
    const incompleteRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: firstCreated.attemptId })
      .expect(409);
    expect((incompleteRes.body as { code: string }).code).toBe(
      LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_UPLOAD_INCOMPLETE,
    );

    // Direct upload fails (500) -> client reports failure -> item becomes FAILED and cannot be opened.
    const failedPut = fakeBunnyStorage.simulateUnsuccessfulDirectPut(
      firstCreated.upload,
      500,
    );
    expect(failedPut).toEqual({ status: 500, stored: false });

    const failReportRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/upload-failed`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: firstCreated.attemptId })
      .expect(200);
    const failedItem = lectureItemMutationResponseSchema.parse(
      failReportRes.body,
    ).item;
    expect(failedItem.attachment).toMatchObject({
      status: 'FAILED',
      failureCode: 'ATTACHMENT_UPLOAD_FAILED',
    });

    const accessDeniedOnFailed = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/access`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(409);
    expect((accessDeniedOnFailed.body as { code: string }).code).toBe(
      LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_NOT_READY,
    );

    const completeDeniedOnFailed = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: firstCreated.attemptId })
      .expect(409);
    expect((completeDeniedOnFailed.body as { code: string }).code).toBe(
      LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_RETRY_NOT_ALLOWED,
    );

    const oversizedBuf = Buffer.alloc(MAX_ATTACHMENT_FILE_SIZE_BYTES + 1, 0x25);
    // Retry issues fresh scoped upload on the SAME Lecture Item without duplicates.
    const retry1Res = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/retry`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        fileName: 'final-review-oversized.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(oversizedBuf),
        fileSizeBytes: SAMPLE_PDF_BYTES_2.byteLength,
        clientUploadId: 'retry-pdf-attempt-01',
      })
      .expect(200);
    const retried1 = lectureAttachmentUploadResponseSchema.parse(
      retry1Res.body,
    );
    expect(retried1.item.id).toBe(firstCreated.item.id);
    expect(retried1.item.sortOrder).toBe(1);
    expect(retried1.item.attachment).toMatchObject({
      status: 'UPLOADING',
      fileName: 'final-review-oversized.pdf',
      failureCode: null,
    });
    expect(await prisma.lectureItem.count({ where: { lectureId } })).toBe(1);

    // Simulate someone bypassing browser checks and uploading >50 MiB to presigned PUT -> upload-complete rejects & deletes object!
    const oversizedPut = fakeBunnyStorage.simulateBrowserDirectPut(
      retried1.upload,
      oversizedBuf,
      new Date('2026-12-14T10:00:00.000Z'),
    );
    expect(oversizedPut.stored).toBe(true);
    const oversizedKey = oversizedPut.storageKey!;

    const oversizedComplete = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: retried1.attemptId })
      .expect(400);
    expect((oversizedComplete.body as { code: string }).code).toBe(
      LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_FILE_TOO_LARGE,
    );
    expect(fakeBunnyStorage.objects.has(oversizedKey)).toBe(false);
    expect(fakeBunnyStorage.deletedStorageKeys).toContain(oversizedKey);

    // Retry a second time with a valid PDF -> completes -> READY -> opens via signed URL!
    const retry2Res = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/retry`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        fileName: 'final-review-fixed.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES_2),
        fileSizeBytes: SAMPLE_PDF_BYTES_2.byteLength,
        clientUploadId: 'retry-pdf-attempt-02',
      })
      .expect(200);
    const retried2 = lectureAttachmentUploadResponseSchema.parse(
      retry2Res.body,
    );
    expect(retried2.item.id).toBe(firstCreated.item.id);
    expect(await prisma.lectureItem.count({ where: { lectureId } })).toBe(1);

    fakeBunnyStorage.simulateBrowserDirectPut(
      retried2.upload,
      SAMPLE_PDF_BYTES_2,
      new Date('2026-12-14T10:00:00.000Z'),
    );

    // A delayed callback from the earlier upload must not affect the new object.
    expect(retried2.attemptId).not.toBe(retried1.attemptId);
    for (const callback of ['upload-failed', 'upload-complete']) {
      const endpoint = `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/${callback}`;
      await request(app.getHttpServer())
        .post(endpoint)
        .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
        .send({})
        .expect(400);
      await request(app.getHttpServer())
        .post(endpoint)
        .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
        .send({ attemptId: retried1.attemptId })
        .expect(409);
    }
    expect(fakeBunnyStorage.objects.size).toBe(1);
    const finalComplete = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: retried2.attemptId })
      .expect(200);
    const readyItem = lectureItemMutationResponseSchema.parse(
      finalComplete.body,
    ).item;
    expect(readyItem.attachment?.status).toBe('READY');
    expect(readyItem.attachment?.fileName).toBe('final-review-fixed.pdf');
    expect(readyItem.attachment?.fileSizeBytes).toBe(
      SAMPLE_PDF_BYTES_2.byteLength,
    );

    // Cannot retry once READY.
    const retryAfterReady = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${firstCreated.item.id}/attachment/retry`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        fileName: 'retry.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
      })
      .expect(409);
    expect((retryAfterReady.body as { code: string }).code).toBe(
      LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_RETRY_NOT_ALLOWED,
    );

    // Reusing clientUploadId after completion is rejected with 409 rather than duplicating.
    const reuseAfterReady = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'ملزمة المراجعة النهائية',
        fileName: 'final-review.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
        clientUploadId: 'idempotent-pdf-key-01',
      })
      .expect(409);
    expect((reuseAfterReady.body as { code: string }).code).toBe(
      LECTURE_ATTACHMENT_ERROR_CODES.ATTACHMENT_RETRY_NOT_ALLOWED,
    );
  });

  it('denies anonymous visitors, Students, other Teachers, and public/unsigned/expired file URLs for paid Attachments, and respects non-DRAFT edit locks', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-att-acl',
      sub: 'owner-att-acl-sub',
      email: 'owner-att-acl@mo3afer.com',
      displayName: 'أستاذ ياسر',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });
    const otherTeacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'other-att-acl',
      sub: 'other-att-acl-sub',
      email: 'other-att-acl@mo3afer.com',
      displayName: 'أستاذ محسن',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });
    const student = await signInAsOnboardedStudent();
    const unapprovedTeacher = await signInAsUnapprovedTeacher();

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
      isFree: false,
      pricePiasters: 4500,
    });

    // Reject non-PDF MIME type and >50 MiB size at API boundary.
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'صورة مرفوضة',
        fileName: 'pic.png',
        mimeType: 'image/png',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: 1024,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'ملف كبير جداً',
        fileName: 'huge.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: MAX_ATTACHMENT_FILE_SIZE_BYTES + 1,
      })
      .expect(400);

    // Create and complete a paid PDF Attachment + a Video item for cross-type check.
    const videoCreate = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ title: 'فيديو مدفوع' })
      .expect(201);
    const videoItemId = lectureVideoUploadResponseSchema.parse(videoCreate.body)
      .item.id;

    const createRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'مذكرة مدفوعة حصرية',
        fileName: 'paid-notes.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: SAMPLE_PDF_BYTES.byteLength,
      })
      .expect(201);
    const created = lectureAttachmentUploadResponseSchema.parse(createRes.body);
    const putResult = fakeBunnyStorage.simulateBrowserDirectPut(
      created.upload,
      SAMPLE_PDF_BYTES,
      new Date('2026-12-14T10:00:00.000Z'),
    );
    const storageKey = putResult.storageKey!;

    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ attemptId: created.attemptId })
      .expect(200);

    // Cross-type item ID check returns 404 LECTURE_ITEM_NOT_FOUND.
    const wrongTypeAccess = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${videoItemId}/attachment/access`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(404);
    expect((wrongTypeAccess.body as { code: string }).code).toBe(
      LECTURE_VIDEO_ERROR_CODES.LECTURE_ITEM_NOT_FOUND,
    );

    const attachmentAsVideoPlayback = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/video/playback`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(404);
    expect((attachmentAsVideoPlayback.body as { code: string }).code).toBe(
      LECTURE_VIDEO_ERROR_CODES.LECTURE_ITEM_NOT_FOUND,
    );

    // Anonymous visitor gets 401 across editor and attachment routes.
    await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .expect(401);
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .send({
        title: 'محاولة مجهول',
        fileName: 'anon.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: 100,
      })
      .expect(401);
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/access`,
      )
      .expect(401);

    // Student and unapproved Teacher get 403.
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/access`,
      )
      .set('Cookie', [`ma3afer_access=${student.accessCookie}`])
      .expect(403);

    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/access`,
      )
      .set('Cookie', [`ma3afer_access=${unapprovedTeacher.accessCookie}`])
      .expect(403);

    // Untrusted Origin returns 403 even for owner.
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/access`,
      )
      .set('Origin', 'https://evil.example')
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(403);

    // Another approved Teacher gets 404 COURSE_NOT_FOUND on editor and all attachment routes.
    const otherDetail = await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
      .expect(404);
    expect((otherDetail.body as { code: string }).code).toBe(
      COURSE_ERROR_CODES.COURSE_NOT_FOUND,
    );

    const otherCreate = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
      .send({
        title: 'ملف متطفل',
        fileName: 'intruder.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: 100,
      })
      .expect(404);
    expect((otherCreate.body as { code: string }).code).toBe(
      COURSE_ERROR_CODES.COURSE_NOT_FOUND,
    );

    const otherAccess = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/access`,
      )
      .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
      .expect(404);
    expect((otherAccess.body as { code: string }).code).toBe(
      COURSE_ERROR_CODES.COURSE_NOT_FOUND,
    );

    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${PLACEHOLDER_UUID}/attachment/access`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(404);

    // Public/unsigned CDN URL and raw storage URL are denied!
    const publicCdnUrl = fakeBunnyStorage.buildPublicCdnUrl(storageKey);
    expect(
      fakeBunnyStorage.requestCdnUrl(
        publicCdnUrl,
        new Date('2026-12-14T10:00:00.000Z'),
      ),
    ).toEqual({ status: 403 });

    const rawStorageUrl = fakeBunnyStorage.buildRawStorageUrl(storageKey);
    expect(fakeBunnyStorage.requestRawStorageUrl(rawStorageUrl)).toEqual({
      status: 401,
    });
    expect(
      fakeBunnyStorage.requestRawStorageUrl(
        rawStorageUrl.replace(
          `/${fakeBunnyStorage.storageZone}/`,
          '/other-zone/',
        ),
      ),
    ).toEqual({
      status: 403,
    });

    // Publish the Course -> mutations lock with 409 COURSE_NOT_EDITABLE, while owner can still open paid Attachment,
    // and signed URL cannot be reused after expiration or path/token tampering.
    await prisma.course.update({
      where: { id: courseId },
      data: { status: CourseStatus.PUBLISHED },
    });

    const createOnPublished = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/attachments`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'ملف بعد النشر',
        fileName: 'after-publish.pdf',
        mimeType: 'application/pdf',
        checksumSha256: checksum(SAMPLE_PDF_BYTES),
        fileSizeBytes: 1024,
      })
      .expect(409);
    expect((createOnPublished.body as { code: string }).code).toBe(
      COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    );

    const ownerAccessOnPublished = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/access`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const signedUrl = teacherAttachmentAccessResponseSchema.parse(
      ownerAccessOnPublished.body,
    ).url;

    // Tampered token or path is rejected.
    expect(
      fakeBunnyStorage.requestCdnUrl(
        signedUrl.replace(/token=HS256-[^&]+/, 'token=HS256-tampered'),
        new Date('2026-12-14T10:01:00.000Z'),
      ),
    ).toEqual({ status: 403 });
    expect(
      fakeBunnyStorage.requestCdnUrl(
        signedUrl.replace(storageKey, 'courses/other/secret.pdf'),
        new Date('2026-12-14T10:01:00.000Z'),
      ),
    ).toEqual({ status: 403 });

    // Expired signed URL (default access TTL 300s) is rejected.
    expect(
      fakeBunnyStorage.requestCdnUrl(
        signedUrl,
        new Date('2026-12-14T10:06:00.000Z'),
      ),
    ).toEqual({ status: 403 });

    // Another Teacher and anonymous visitor are still denied on published paid Attachment.
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/access`,
      )
      .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
      .expect(404);
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/attachment/access`,
      )
      .expect(401);
  });
});
