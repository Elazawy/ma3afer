import type { INestApplication } from '@nestjs/common';
import {
  COURSE_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  LECTURE_VIDEO_ERROR_CODES,
  bunnyStreamWebhookResponseSchema,
  courseOutlineResponseSchema,
  lectureItemMutationResponseSchema,
  lectureVideoUploadResponseSchema,
  teacherCourseDetailResponseSchema,
  teacherVideoPlaybackResponseSchema,
} from '@ma3afer/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { GRADE_IDS, TRACK_IDS } from '../src/catalog/academic-catalog.seed';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  FakeClock,
  FakeGoogleOAuthClient,
  completeGoogleSignInFlow,
} from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeBunnyStreamClient } from './helpers/fake-bunny-stream.client';
import { FakePrivateEvidenceStorage } from './helpers/fake-private-evidence-storage';
import { resetTestDatabase } from './helpers/test-database';

const SAMPLE_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
]);
const SAMPLE_VIDEO_BYTES = Buffer.from('FAKE_MP4_STREAM_BYTES_FOR_TESTING');
const PLACEHOLDER_UUID = '70000000-0000-4000-8000-000000000099';

describe('Teacher Lecture Video Upload, Processing, Recovery, Reorder & Playback (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;
  let fakeStorage: FakePrivateEvidenceStorage;
  let fakeBunny: FakeBunnyStreamClient;

  beforeAll(async () => {
    fakeClock = new FakeClock(new Date('2026-12-14T10:00:00.000Z'));
    fakeGoogle = new FakeGoogleOAuthClient();
    fakeStorage = new FakePrivateEvidenceStorage();
    fakeBunny = new FakeBunnyStreamClient();
    app = await createTestApp({
      clock: fakeClock,
      googleOAuthClient: fakeGoogle,
      privateEvidenceStorage: fakeStorage,
      bunnyStreamClient: fakeBunny,
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    fakeGoogle.profilesByCode.clear();
    fakeStorage.clear();
    fakeBunny.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  async function signInAsAdmin(
    suffix = '1',
  ): Promise<{ accessCookie: string; userId: string }> {
    const email = `admin-video-${suffix}@mo3afer.com`;
    const login = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      `admin-video-code-${suffix}`,
      {
        providerId: `admin-video-sub-${suffix}`,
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
      .send({ nameAr: 'الفيزياء', slug: 'physics-video' })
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
        yearsOfExperience: 6,
        sampleVideoUrl: 'https://www.youtube.com/watch?v=demo18',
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

  async function createCourseWithLecture(params: {
    teacherCookie: string;
    offeringId: string;
    courseTitle?: string;
  }) {
    const courseRes = await request(app.getHttpServer())
      .post('/teacher/courses')
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({
        subjectOfferingId: params.offeringId,
        academicYear: '2026/2027',
        title: params.courseTitle ?? 'كورس الفيزياء الحديثة',
      })
      .expect(201);
    const courseId = (courseRes.body as { course: { id: string } }).course.id;

    const sectionRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections`)
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({ title: 'الوحدة الأولى' })
      .expect(201);
    const sectionId = (sectionRes.body as { section: { id: string } }).section
      .id;

    const lectureRes = await request(app.getHttpServer())
      .post(`/teacher/courses/${courseId}/sections/${sectionId}/lectures`)
      .set('Cookie', [`ma3afer_access=${params.teacherCookie}`])
      .send({ title: 'المحاضرة الأولى', isFree: false, pricePiasters: 2500 })
      .expect(201);
    const lectureId = (lectureRes.body as { lecture: { id: string } }).lecture
      .id;

    return { courseId, sectionId, lectureId };
  }

  function sendSignedWebhook(payload: Record<string, unknown>) {
    const raw = JSON.stringify(payload);
    const sig = fakeBunny.signWebhookPayload(raw);
    return request(app.getHttpServer())
      .post('/webhooks/bunny/stream')
      .set('Content-Type', 'application/json')
      .set('X-BunnyStream-Signature', sig)
      .send(raw);
  }

  it('issues scoped upload authorization for owned Lectures, tracks UPLOADING -> PROCESSING -> READY (only when DRM is ready), ignores duplicate/stale webhooks, and authorizes playback for the owner only', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-vid-1',
      sub: 'owner-vid-sub-1',
      email: 'owner-vid-1@mo3afer.com',
      displayName: 'أستاذ طارق',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });
    const otherTeacher = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'other-vid-1',
      sub: 'other-vid-sub-1',
      email: 'other-vid-1@mo3afer.com',
      displayName: 'أستاذ وائل',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
    });

    const createRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: '  الجزء   الأول:   مقدمة   الفيزياء  ',
        fileName: 'intro-physics.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: SAMPLE_VIDEO_BYTES.byteLength,
        clientUploadId: 'client-upload-happy-1',
      })
      .expect(201);

    const created = lectureVideoUploadResponseSchema.parse(createRes.body);
    expect(created.item.title).toBe('الجزء الأول: مقدمة الفيزياء');
    expect(created.item.sortOrder).toBe(1);
    expect(created.item.video).toMatchObject({
      status: 'UPLOADING',
      drmReady: false,
      encodeProgress: 0,
      fileName: 'intro-physics.mp4',
      mimeType: 'video/mp4',
      fileSizeBytes: SAMPLE_VIDEO_BYTES.byteLength,
    });
    expect(created.upload).toMatchObject({
      provider: 'BUNNY_STREAM',
      protocol: 'TUS',
      endpoint: fakeBunny.tusEndpoint,
      libraryId: fakeBunny.libraryId,
    });
    expect(JSON.stringify(createRes.body)).not.toContain(
      'fake-bunny-stream-api-key',
    );
    expect(JSON.stringify(createRes.body)).not.toContain(
      'fake-bunny-token-auth-key',
    );

    // Repeating create with the same clientUploadId never creates duplicate Lecture Items
    const dupCreateRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'الجزء الأول: مقدمة الفيزياء',
        fileName: 'intro-physics.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: SAMPLE_VIDEO_BYTES.byteLength,
        clientUploadId: 'client-upload-happy-1',
      })
      .expect(201);
    const dupCreated = lectureVideoUploadResponseSchema.parse(
      dupCreateRes.body,
    );
    expect(dupCreated.item.id).toBe(created.item.id);
    expect(dupCreated.sections[0]?.lectures[0]?.items).toHaveLength(1);
    expect(fakeBunny.createVideoCallCount).toBe(1);

    // Unready playback is denied
    const unreadyPlaybackRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/video/playback`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(409);
    expect(unreadyPlaybackRes.body).toMatchObject({
      code: LECTURE_VIDEO_ERROR_CODES.VIDEO_NOT_READY,
    });

    // Calling upload-complete before Bunny actually received bytes does NOT wedge the video into PROCESSING
    const prematureComplete = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/video/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    expect(
      lectureItemMutationResponseSchema.parse(prematureComplete.body).item.video
        ?.status,
    ).toBe('UPLOADING');

    // Browser sends video bytes directly to Bunny Stream using scoped upload auth
    fakeBunny.simulateBrowserTusUpload(
      created.upload,
      SAMPLE_VIDEO_BYTES,
      fakeClock.now(),
    );
    expect(fakeBunny.videos.get(created.upload.videoId)?.uploadedBytes).toBe(
      SAMPLE_VIDEO_BYTES.byteLength,
    );

    // Notify API upload completed -> PROCESSING
    const completeRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/video/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const completed = lectureItemMutationResponseSchema.parse(completeRes.body);
    expect(completed.item.video).toMatchObject({
      status: 'PROCESSING',
      drmReady: false,
    });
    expect(completed.item.video?.uploadedAt).not.toBeNull();

    // Replaying create with the same clientUploadId after upload moved past UPLOADING must NOT re-issue upload credentials
    const postUploadCreateReplay = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'الجزء الأول: مقدمة الفيزياء',
        clientUploadId: 'client-upload-happy-1',
      })
      .expect(409);
    expect(postUploadCreateReplay.body).toMatchObject({
      code: LECTURE_VIDEO_ERROR_CODES.VIDEO_RETRY_NOT_ALLOWED,
    });

    // Missing or tampered webhook signature rejected
    await request(app.getHttpServer())
      .post('/webhooks/bunny/stream')
      .send({
        VideoLibraryId: Number(fakeBunny.libraryId),
        VideoGuid: created.upload.videoId,
        Status: 3,
      })
      .expect(401);

    await request(app.getHttpServer())
      .post('/webhooks/bunny/stream')
      .set('X-BunnyStream-Signature', '0'.repeat(64))
      .send({
        VideoLibraryId: Number(fakeBunny.libraryId),
        VideoGuid: created.upload.videoId,
        Status: 3,
      })
      .expect(401);

    // Webhook Status 4 (ResolutionFinished) stays PROCESSING
    fakeBunny.setVideoState(created.upload.videoId, {
      phase: 'PROCESSING',
      encodeProgress: 55,
      transcodingComplete: false,
      drmReady: false,
    });
    const resFinishedWebhook = await sendSignedWebhook({
      VideoLibraryId: Number(fakeBunny.libraryId),
      VideoGuid: created.upload.videoId,
      Status: 4,
    }).expect(200);
    expect(
      bunnyStreamWebhookResponseSchema.parse(resFinishedWebhook.body),
    ).toEqual({
      received: true,
      applied: true,
      status: 'PROCESSING',
    });

    // Webhook Status 3 when transcoding is done but MediaCage DRM is NOT ready yet -> stays PROCESSING!
    fakeBunny.setVideoState(created.upload.videoId, {
      phase: 'FINISHED',
      transcodingComplete: true,
      drmReady: false,
      encodeProgress: 100,
      durationSeconds: 485,
    });
    const drmPendingWebhook = await sendSignedWebhook({
      VideoLibraryId: Number(fakeBunny.libraryId),
      VideoGuid: created.upload.videoId,
      Status: 3,
    }).expect(200);
    expect(
      bunnyStreamWebhookResponseSchema.parse(drmPendingWebhook.body),
    ).toEqual({
      received: true,
      applied: true,
      status: 'PROCESSING',
    });

    // Playback MUST still be denied while DRM preparation is incomplete
    const drmPendingPlayback = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/video/playback`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(409);
    expect(drmPendingPlayback.body).toMatchObject({
      code: LECTURE_VIDEO_ERROR_CODES.VIDEO_NOT_READY,
    });

    // Now MediaCage DRM is ready + webhook Status 3 -> READY!
    fakeClock.advanceMs(60_000);
    fakeBunny.setVideoState(created.upload.videoId, {
      phase: 'FINISHED',
      transcodingComplete: true,
      drmReady: true,
      encodeProgress: 100,
      durationSeconds: 485,
    });
    const readyWebhook = await sendSignedWebhook({
      VideoLibraryId: Number(fakeBunny.libraryId),
      VideoGuid: created.upload.videoId,
      Status: 3,
    }).expect(200);
    expect(bunnyStreamWebhookResponseSchema.parse(readyWebhook.body)).toEqual({
      received: true,
      applied: true,
      status: 'READY',
    });

    // Repeated and out-of-order webhooks are idempotent and create zero duplicates
    const dupReadyWebhook = await sendSignedWebhook({
      VideoLibraryId: Number(fakeBunny.libraryId),
      VideoGuid: created.upload.videoId,
      Status: 3,
    }).expect(200);
    expect(
      bunnyStreamWebhookResponseSchema.parse(dupReadyWebhook.body),
    ).toEqual({
      received: true,
      applied: false,
      status: 'READY',
    });

    const staleProcessingWebhook = await sendSignedWebhook({
      VideoLibraryId: Number(fakeBunny.libraryId),
      VideoGuid: created.upload.videoId,
      Status: 2,
    }).expect(200);
    expect(
      bunnyStreamWebhookResponseSchema.parse(staleProcessingWebhook.body),
    ).toEqual({
      received: true,
      applied: false,
      status: 'READY',
    });

    // Owner authorizes playback and gets signed Bunny embed URL
    const playbackRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/video/playback`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const playback = teacherVideoPlaybackResponseSchema.parse(playbackRes.body);
    expect(playback).toMatchObject({
      itemId: created.item.id,
      videoId: created.item.video?.id,
      provider: 'BUNNY_STREAM',
      drmEnabled: true,
      durationSeconds: 485,
    });
    expect(
      fakeBunny.verifyPlaybackUrl(
        playback.embedUrl,
        created.upload.videoId,
        fakeClock.now(),
      ),
    ).toBe(true);

    // Another Teacher cannot upload, sync, or play another Teacher's Video
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${created.item.id}/video/playback`,
      )
      .set('Cookie', [`ma3afer_access=${otherTeacher.accessCookie}`])
      .expect(404);

    // Reopen Course and verify single READY item persisted cleanly
    const detailRes = await request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}`)
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const detail = teacherCourseDetailResponseSchema.parse(detailRes.body);
    const items = detail.sections[0]?.lectures[0]?.items ?? [];
    expect(items).toHaveLength(1);
    expect(items[0]?.video).toMatchObject({
      status: 'READY',
      drmReady: true,
      encodeProgress: 100,
      durationSeconds: 485,
    });
  });

  it('recovers from both upload failure and provider transcoding failure on the same Lecture Item without duplicates, and ignores stale webhooks for the replaced Bunny video', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-vid-recovery',
      sub: 'owner-vid-recovery-sub',
      email: 'owner-vid-recovery@mo3afer.com',
      displayName: 'أستاذ نبيل',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
    });

    // Attempt 1: browser direct upload fails
    const createRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        title: 'تجربة الاسترداد',
        fileName: 'attempt-1.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: 1024,
      })
      .expect(201);
    const first = lectureVideoUploadResponseSchema.parse(createRes.body);
    const firstBunnyVideoId = first.upload.videoId;

    const failRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/upload-failed`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ reason: 'انقطاع الشبكة أثناء الرفع' })
      .expect(200);
    const failed = lectureItemMutationResponseSchema.parse(failRes.body);
    expect(failed.item.video).toMatchObject({
      status: 'FAILED',
      failureReason: 'انقطاع الشبكة أثناء الرفع',
    });

    // Retry Attempt 2 with clientUploadId (and duplicate retry call) keeps the SAME Lecture Item ID
    const retryRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/retry`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        fileName: 'attempt-2.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: SAMPLE_VIDEO_BYTES.byteLength,
        clientUploadId: 'retry-attempt-2-id',
      })
      .expect(200);
    const retried = lectureVideoUploadResponseSchema.parse(retryRes.body);
    expect(retried.item.id).toBe(first.item.id);
    expect(retried.item.sortOrder).toBe(1);
    expect(retried.item.video).toMatchObject({
      status: 'UPLOADING',
      drmReady: false,
      failureReason: null,
      fileName: 'attempt-2.mp4',
    });
    expect(retried.upload.videoId).not.toBe(firstBunnyVideoId);
    expect(fakeBunny.deletedVideoIds).toContain(firstBunnyVideoId);
    expect(retried.sections[0]?.lectures[0]?.items).toHaveLength(1);

    const dupRetryRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/retry`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        fileName: 'attempt-2.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: SAMPLE_VIDEO_BYTES.byteLength,
        clientUploadId: 'retry-attempt-2-id',
      })
      .expect(200);
    expect(
      lectureVideoUploadResponseSchema.parse(dupRetryRes.body).upload.videoId,
    ).toBe(retried.upload.videoId);

    // Delayed webhook for the old replaced Bunny video is ignored safely
    const staleOldWebhook = await sendSignedWebhook({
      VideoLibraryId: Number(fakeBunny.libraryId),
      VideoGuid: firstBunnyVideoId,
      Status: 5,
    }).expect(200);
    expect(
      bunnyStreamWebhookResponseSchema.parse(staleOldWebhook.body),
    ).toEqual({
      received: true,
      applied: false,
      status: null,
    });

    // Complete Attempt 2 upload -> provider transcoding FAILS (Status 5 webhook)
    fakeBunny.simulateBrowserTusUpload(
      retried.upload,
      SAMPLE_VIDEO_BYTES,
      fakeClock.now(),
    );
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);

    // Cannot retry while PROCESSING
    const retryWhileProcessing = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/retry`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ clientUploadId: 'retry-while-processing' })
      .expect(409);
    expect(retryWhileProcessing.body).toMatchObject({
      code: LECTURE_VIDEO_ERROR_CODES.VIDEO_RETRY_NOT_ALLOWED,
    });

    const transcodeFailWebhook = await sendSignedWebhook({
      VideoLibraryId: Number(fakeBunny.libraryId),
      VideoGuid: retried.upload.videoId,
      Status: 5,
    }).expect(200);
    expect(
      bunnyStreamWebhookResponseSchema.parse(transcodeFailWebhook.body),
    ).toEqual({
      received: true,
      applied: true,
      status: 'FAILED',
    });

    // Retry Attempt 3 succeeds via sync endpoint -> READY -> playback succeeds
    const retry3Res = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/retry`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        fileName: 'attempt-3-final.mp4',
        mimeType: 'video/mp4',
        fileSizeBytes: SAMPLE_VIDEO_BYTES.byteLength,
        clientUploadId: 'retry-attempt-3-id',
      })
      .expect(200);
    const retry3 = lectureVideoUploadResponseSchema.parse(retry3Res.body);
    expect(retry3.item.id).toBe(first.item.id);
    expect(retry3.sections[0]?.lectures[0]?.items).toHaveLength(1);

    fakeBunny.simulateBrowserTusUpload(
      retry3.upload,
      SAMPLE_VIDEO_BYTES,
      fakeClock.now(),
    );
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);

    fakeBunny.setVideoState(retry3.upload.videoId, {
      phase: 'FINISHED',
      transcodingComplete: true,
      drmReady: true,
      encodeProgress: 100,
      durationSeconds: 615,
    });
    const syncRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/sync`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    const synced = lectureItemMutationResponseSchema.parse(syncRes.body);
    expect(synced.item.video).toMatchObject({
      status: 'READY',
      drmReady: true,
      encodeProgress: 100,
      durationSeconds: 615,
    });
    expect(synced.sections[0]?.lectures[0]?.items).toHaveLength(1);

    // Retrying READY video is rejected
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/retry`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({})
      .expect(409);

    const playbackRes = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${first.item.id}/video/playback`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    expect(
      fakeBunny.verifyPlaybackUrl(
        teacherVideoPlaybackResponseSchema.parse(playbackRes.body).embedUrl,
        retry3.upload.videoId,
        fakeClock.now(),
      ),
    ).toBe(true);
  });

  it('reorders Video Lecture Items cleanly, rejects invalid reorder IDs, and enforces DRAFT edit rules and access guards', async () => {
    const catalog = await seedCatalogAndOutline();
    const owner = await approveTeacher({
      adminCookie: catalog.admin.accessCookie,
      code: 'owner-vid-order',
      sub: 'owner-vid-order-sub',
      email: 'owner-vid-order@mo3afer.com',
      displayName: 'أستاذ حسن',
      selections: [
        { subjectId: catalog.subjectId, gradeId: GRADE_IDS.SECONDARY_3 },
      ],
    });

    const { courseId, sectionId, lectureId } = await createCourseWithLecture({
      teacherCookie: owner.accessCookie,
      offeringId: catalog.offeringId,
    });

    const item1 = lectureVideoUploadResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(
            `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
          )
          .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
          .send({ title: 'الفيديو الأول' })
          .expect(201)
      ).body,
    );
    const item2 = lectureVideoUploadResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(
            `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
          )
          .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
          .send({ title: 'الفيديو الثاني' })
          .expect(201)
      ).body,
    );
    const item3 = lectureVideoUploadResponseSchema.parse(
      (
        await request(app.getHttpServer())
          .post(
            `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
          )
          .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
          .send({ title: 'الفيديو الثالث' })
          .expect(201)
      ).body,
    );

    const reorderRes = await request(app.getHttpServer())
      .put(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/reorder`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        itemIds: [item3.item.id, item1.item.id, item2.item.id],
      })
      .expect(200);
    const reordered = courseOutlineResponseSchema.parse(reorderRes.body);
    expect(
      reordered.sections[0]?.lectures[0]?.items.map((item) => ({
        id: item.id,
        sortOrder: item.sortOrder,
      })),
    ).toEqual([
      { id: item3.item.id, sortOrder: 1 },
      { id: item1.item.id, sortOrder: 2 },
      { id: item2.item.id, sortOrder: 3 },
    ]);

    // Invalid permutation rejected with INVALID_REORDER_IDS
    const badReorderRes = await request(app.getHttpServer())
      .put(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/reorder`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({
        itemIds: [item1.item.id, PLACEHOLDER_UUID, item2.item.id],
      })
      .expect(400);
    expect(badReorderRes.body).toMatchObject({
      code: COURSE_OUTLINE_ERROR_CODES.INVALID_REORDER_IDS,
    });

    // Make item3 READY before locking Course out of DRAFT
    fakeBunny.simulateBrowserTusUpload(
      item3.upload,
      SAMPLE_VIDEO_BYTES,
      fakeClock.now(),
    );
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${item3.item.id}/video/upload-complete`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);
    fakeBunny.setVideoState(item3.upload.videoId, {
      phase: 'FINISHED',
      transcodingComplete: true,
      drmReady: true,
      encodeProgress: 100,
      durationSeconds: 180,
    });
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${item3.item.id}/video/sync`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);

    // Move Course out of DRAFT -> outline/item mutations blocked, but owner preview playback works
    await prisma.course.update({
      where: { id: courseId },
      data: { status: 'IN_REVIEW' },
    });

    const lockedAdd = await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ title: 'محاولة بعد المراجعة' })
      .expect(409);
    expect(lockedAdd.body).toMatchObject({
      code: COURSE_ERROR_CODES.COURSE_NOT_EDITABLE,
    });

    await request(app.getHttpServer())
      .put(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/reorder`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .send({ itemIds: [item1.item.id, item2.item.id, item3.item.id] })
      .expect(409);

    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${item3.item.id}/video/playback`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .expect(200);

    // Untrusted Origin rejected
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/${item3.item.id}/video/playback`,
      )
      .set('Cookie', [`ma3afer_access=${owner.accessCookie}`])
      .set('Origin', 'https://evil.example')
      .expect(403);

    // Unauthenticated call rejected
    await request(app.getHttpServer())
      .post(
        `/teacher/courses/${courseId}/sections/${sectionId}/lectures/${lectureId}/items/videos`,
      )
      .send({ title: 'بلا جلسة' })
      .expect(401);
  });
});
