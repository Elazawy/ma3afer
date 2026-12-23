import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  asPiasters,
  contentCodeBatchSchema,
  REFUND_ERROR_CODES,
  refundEligibilityResponseSchema,
  refundPolicySettingsSchema,
  studentWalletSchema,
  teacherDashboardResponseSchema,
} from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { EarningsSettlementService } from '../src/ledger/earnings-settlement.service';
import { LedgerService } from '../src/ledger/ledger.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeBunnyStreamClient } from './helpers/fake-bunny-stream.client';
import { damagedPurchase } from './helpers/damaged-purchase';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

const POLICY_PATH = '/admin/refunds/policy';
const ELIGIBILITY_PATH = '/admin/refunds/eligibility';
const DAY_MS = 24 * 60 * 60 * 1000;
const RECONCILE_SQL = readFileSync(
  join(__dirname, '../prisma/reconcile-ledger.sql'),
  'utf8',
);

type ReconcileRow = {
  scope: string;
  transaction_id: string | null;
  account_id: string | null;
  kind: string | null;
  user_id: string | null;
  net_piasters: bigint;
  valid: boolean | null;
  commission_rate_bps: number | null;
};

describe('Admin Refund policy & Purchase eligibility (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let client: ReturnType<typeof studentClient>;
  let prisma: PrismaService;
  const google = new FakeGoogleOAuthClient();
  const stream = new FakeBunnyStreamClient();
  const clock = new FakeClock(new Date('2026-12-20T12:00:00.000Z'));
  const whatsapp = {
    sendCode: jest
      .fn<Promise<void>, [string, string]>()
      .mockResolvedValue(undefined),
  };

  function setClockTo(ms: number) {
    clock.advanceMs(ms - clock.now().getTime());
  }

  beforeAll(async () => {
    app = await createTestApp({
      googleOAuthClient: google,
      bunnyStreamClient: stream,
      clock,
      whatsapp,
      authConfig: {
        accessTokenTtlSeconds: 60 * 60 * 24 * 30,
      },
    });
    client = studentClient(app, google);
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    setClockTo(Date.now());
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  function reconcile() {
    return prisma.$queryRawUnsafe<ReconcileRow[]>(RECONCILE_SQL);
  }

  async function expectReconciledLedger() {
    const rows = await reconcile();
    expect(rows.some((row) => row.scope === 'transaction')).toBe(true);
    expect(rows.filter((row) => row.valid === false)).toEqual([]);
    return rows;
  }

  async function signInAdmin(name = 'admin') {
    const cookie = await client.signIn(name);
    await promoteUserToAdmin(prisma, `${name}@mo3afer.com`);
    return cookie;
  }

  async function fundedStudent(amount = 30_000, name = 'student') {
    const student = await client.student(name);
    await client.requestCode(student.cookie).expect(200);
    await client
      .confirm(student.cookie, whatsapp.sendCode.mock.calls.at(-1)![1])
      .expect(200);
    await app.get(LedgerService).post('شحن المحفظة', [
      { kind: 'RECHARGE_CODE_LIABILITY', amountPiasters: asPiasters(-amount) },
      {
        kind: 'STUDENT_WALLET',
        userId: student.id,
        amountPiasters: asPiasters(amount),
      },
    ]);
    return student;
  }

  async function addVideo(
    lectureId: string,
    sortOrder: number,
    options: {
      durationSeconds?: number | null;
      status?: 'READY' | 'UPLOADING' | 'FAILED';
      title?: string;
    } = {},
  ) {
    const title = options.title ?? `فيديو ${sortOrder}`;
    const { videoId: bunnyVideoId } = await stream.createVideo({ title });
    const status = options.status ?? 'READY';
    const item = await prisma.lectureItem.create({
      data: {
        lectureId,
        title,
        type: 'VIDEO',
        sortOrder,
        video: {
          create: {
            bunnyLibraryId: stream.libraryId,
            bunnyVideoId,
            status,
            drmReady: status === 'READY',
            durationSeconds:
              options.durationSeconds === undefined
                ? 100
                : options.durationSeconds,
          },
        },
      },
      include: { video: true },
    });
    return { item, video: item.video! };
  }

  async function publishedCourse(name = 'teacher') {
    const teacherCookie = await client.signIn(name);
    const teacher = await prisma.user.update({
      where: { email: `${name}@mo3afer.com` },
      data: {
        role: 'TEACHER',
        displayName: `أ. ${name}`,
        onboardingCompletedAt: new Date(),
        teacherProfile: { create: {} },
        teacherApplication: {
          create: {
            status: 'APPROVED',
            reviewedAt: new Date('2026-12-18T10:00:00.000Z'),
          },
        },
      },
    });
    const subject = await prisma.subject.create({
      data: {
        slug: `physics-${name}-${randomUUID().slice(0, 6)}`,
        nameAr: 'الفيزياء',
        sortOrder: 1,
      },
    });
    const { gradeId, trackId } = await prisma.gradeTrack.findFirstOrThrow();
    const offering = await prisma.subjectOffering.create({
      data: { subjectId: subject.id, gradeId, trackId, sortOrder: 1 },
    });
    const course = await prisma.course.create({
      data: {
        teacherId: teacher.id,
        subjectOfferingId: offering.id,
        academicYear: '2026/2027',
        title: `الفيزياء — ${name}`,
        status: 'PUBLISHED',
      },
    });
    const section = await prisma.section.create({
      data: {
        courseId: course.id,
        title: 'الحركة',
        sortOrder: 1,
        lectures: {
          create: [
            { title: 'السرعة', sortOrder: 1, pricePiasters: 3005 },
            { title: 'العجلة', sortOrder: 2, pricePiasters: 3005 },
          ],
        },
      },
      include: { lectures: { orderBy: { sortOrder: 'asc' } } },
    });
    return {
      teacher,
      teacherCookie,
      course,
      section,
      first: section.lectures[0],
      second: section.lectures[1],
    };
  }

  async function buyLecture(
    student: { id: string; cookie: string },
    lectureId: string,
    pricePiasters = 3005,
  ) {
    const res = await http()
      .post('/student/lecture-purchases')
      .set('Cookie', student.cookie)
      .send({
        expectedUserId: student.id,
        lectureId,
        pricePiasters,
      })
      .expect(200);
    const wallet = studentWalletSchema.parse(res.body);
    return wallet.activity[0];
  }

  async function buyPackage(
    student: { id: string; cookie: string },
    pkg: {
      id: string;
      pricePiasters: number;
      lectureIds: string[];
      overlapLectureIds?: string[];
    },
  ) {
    const res = await http()
      .post('/student/package-purchases')
      .set('Cookie', student.cookie)
      .send({
        expectedUserId: student.id,
        packageId: pkg.id,
        pricePiasters: pkg.pricePiasters,
        lectureIds: pkg.lectureIds,
        overlapLectureIds: pkg.overlapLectureIds ?? [],
      })
      .expect(200);
    const wallet = studentWalletSchema.parse(res.body);
    return wallet.activity[0];
  }

  async function setPolicy(
    adminCookie: string,
    body: {
      earningHoldDays: number;
      refundWatchThresholdPercent: number | null;
    },
  ) {
    const res = await http()
      .put(POLICY_PATH)
      .set('Cookie', adminCookie)
      .send(body)
      .expect(200);
    return refundPolicySettingsSchema.parse(res.body);
  }

  async function checkEligibility(adminCookie: string, receipt: string) {
    const res = await http()
      .get(ELIGIBILITY_PATH)
      .query({ receipt })
      .set('Cookie', adminCookie)
      .expect(200);
    return refundEligibilityResponseSchema.parse(res.body);
  }

  function refund(cookie: string, purchaseId: string) {
    return http()
      .post('/admin/refunds')
      .set('Cookie', cookie)
      .send({ purchaseId });
  }

  async function wallet(cookie: string) {
    return studentWalletSchema.parse(
      (await client.wallet(cookie).expect(200)).body,
    );
  }

  it('refunds a Lecture at the original commission, preserving the receipt and reversing every piaster', async () => {
    const admin = await signInAdmin();
    const student = await fundedStudent();
    const { first, teacher } = await publishedCourse();
    await setPolicy(admin, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 20,
    });
    const sale = await buyLecture(student, first.id);
    setClockTo(Date.parse(sale.postedAt) + 60_000);
    const review = await checkEligibility(admin, sale.transactionId);
    expect(review.eligible).toBe(true);
    expect(review.purchase).toMatchObject({
      pricePiasters: 3005,
      commissionPiasters: 301,
      earningPiasters: 2704,
    });
    await http()
      .put('/admin/platform-commission')
      .set('Cookie', admin)
      .send({ commissionRateBps: 2500 })
      .expect(200);

    const actor = await http().get('/auth/me').set('Cookie', admin).expect(200);
    const result = await refund(admin, review.purchase.id).expect(200);
    const receipt = await checkEligibility(admin, sale.transactionId);
    expect(receipt).toMatchObject({
      reasonCode: 'ALREADY_REFUNDED',
      purchase: { ...review.purchase, status: 'REFUNDED' },
      refund: {
        adminId: (actor.body as { id: string }).id,
      },
    });
    expect(result.body).toMatchObject(receipt);
    await expect(
      prisma.purchase.update({
        where: { id: review.purchase.id },
        data: { commissionPiasters: 300, earningPiasters: 2705 },
      }),
    ).rejects.toThrow('Ledger records are immutable');
    const after = await wallet(student.cookie);
    expect(after.balancePiasters).toBe(30_000);
    expect(after.access).toBeUndefined();
    const [credit, original] = after.activity;
    expect(original).toEqual({
      ...sale,
      purchase: { ...sale.purchase, status: 'REFUNDED' },
    });
    expect(credit).toMatchObject({
      amountPiasters: 3005,
      refundOfTransactionId: sale.transactionId,
    });
    expect(receipt).toMatchObject({
      refund: {
        transactionId: credit.transactionId,
        refundedAt: credit.postedAt,
      },
    });

    await app
      .get(EarningsSettlementService)
      .run(new Date(Date.parse(sale.postedAt) + 8 * DAY_MS));
    const rows = await expectReconciledLedger();
    expect(rows).toContainEqual(
      expect.objectContaining({
        transaction_id: credit.transactionId,
        valid: true,
        commission_rate_bps: 1000,
        net_piasters: 0n,
      }),
    );
    expect(rows).toContainEqual(
      expect.objectContaining({
        kind: 'TEACHER_PENDING',
        user_id: teacher.id,
        net_piasters: 0n,
      }),
    );
    expect(rows).toContainEqual(
      expect.objectContaining({ kind: 'PLATFORM_REVENUE', net_piasters: 0n }),
    );
  });

  it('keeps independent Lecture access and Teacher sale history after concurrent Package Refunds', async () => {
    const admin = await signInAdmin();
    const student = await fundedStudent();
    const { first, second, course, teacherCookie } = await publishedCourse();
    await setPolicy(admin, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });
    const lecture = await buyLecture(student, first.id);
    const lectureIds = [first.id, second.id];
    const pkg = await prisma.package.create({
      data: {
        courseId: course.id,
        name: 'باقة الحركة',
        pricePiasters: 5005,
        lectures: { create: lectureIds.map((lectureId) => ({ lectureId })) },
      },
    });
    const sale = await buyPackage(student, {
      ...pkg,
      lectureIds,
      overlapLectureIds: [first.id],
    });
    setClockTo(Date.parse(sale.postedAt) + 60_000);
    const review = await checkEligibility(admin, sale.transactionId);
    expect(review).toMatchObject({
      eligible: true,
      watchCoverage: { hasOverlappingAccess: true },
    });
    const confirm = () => refund(admin, review.purchase.id);
    const results = await Promise.all([confirm(), confirm()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    await confirm().expect(409);
    const after = await wallet(student.cookie);
    expect(after).toMatchObject({
      balancePiasters: 26995,
      access: { lectureIds: [first.id], packageIds: [] },
    });
    expect(after.activity.filter((a) => a.refundOfTransactionId)).toMatchObject(
      [{ amountPiasters: 5005, refundOfTransactionId: sale.transactionId }],
    );
    expect(after.activity).toContainEqual(lecture);
    const study = (id: string) =>
      http()
        .get(`/student/courses/${course.id}/lectures/${id}`)
        .set('Cookie', student.cookie);
    await study(first.id).expect(200);
    await study(second.id).expect(404);
    const dashboard = await http()
      .get('/teacher/dashboard')
      .set('Cookie', teacherCookie)
      .expect(200);
    expect(
      teacherDashboardResponseSchema.parse(dashboard.body).earnings,
    ).toMatchObject({
      pendingPiasters: 2704,
      sales: [
        {
          id: review.purchase.id,
          status: 'REFUNDED',
          pricePiasters: 5005,
          earningPiasters: 4504,
        },
        { id: lecture.purchase!.id, status: 'COMPLETED' },
      ],
    });
    await expectReconciledLedger();
  });

  it('rechecks Admin authority, policy and new playback at confirmation without changing the sale', async () => {
    const admin = await signInAdmin();
    const student = await fundedStudent();
    const { first, course, teacherCookie } = await publishedCourse();
    const { item } = await addVideo(first.id, 1);
    const configure = (refundWatchThresholdPercent: number | null) =>
      setPolicy(admin, { earningHoldDays: 7, refundWatchThresholdPercent });
    await configure(20);
    const sale = await buyLecture(student, first.id);
    setClockTo(Date.parse(sale.postedAt) + 60_000);
    const review = await checkEligibility(admin, sale.transactionId);
    expect(review.eligible).toBe(true);
    const id = review.purchase.id;
    const before = await wallet(student.cookie);
    const ledgerBefore = await reconcile();
    await http().post('/admin/refunds').send({ purchaseId: id }).expect(401);
    for (const cookie of [student.cookie, teacherCookie]) {
      await refund(cookie, id).expect(403);
    }
    await refund(admin, id).set('Origin', 'https://evil.example').expect(403);
    await refund(admin, id).send({ pricePiasters: 10000 }).expect(400);
    await configure(null);
    expect((await refund(admin, id).expect(409)).body).toMatchObject({
      code: 'WATCH_THRESHOLD_NOT_CONFIGURED',
    });
    await configure(20);

    const path = `/student/courses/${course.id}/lectures/${first.id}/items/${item.id}/video/playback`;
    const started = await http()
      .post(path)
      .set('Cookie', student.cookie)
      .expect(200);
    clock.advanceMs(15_000);
    await http()
      .patch(path)
      .set('Cookie', student.cookie)
      .send({
        sessionId: (started.body as { sessionId: string }).sessionId,
        segments: [{ startMs: 0, endMs: 20000 }],
        stop: true,
      })
      .expect(200);
    expect((await refund(admin, id).expect(409)).body).toMatchObject({
      code: 'WATCH_THRESHOLD_REACHED',
    });

    await configure(30);
    setClockTo(Date.parse(sale.postedAt) + 3 * DAY_MS);
    expect((await refund(admin, id).expect(409)).body).toMatchObject({
      code: 'REFUND_WINDOW_EXPIRED',
    });
    setClockTo(Date.parse(sale.postedAt) + DAY_MS);
    expect((await checkEligibility(admin, id)).eligible).toBe(true);
    await prisma.user.update({
      where: { email: 'admin@mo3afer.com' },
      data: { role: 'STUDENT' },
    });
    await refund(admin, id).expect(403);
    expect(await wallet(student.cookie)).toEqual(before);
    expect(await reconcile()).toEqual(ledgerBefore);
  });

  it('rolls back the credit, reversals and revocation when the Refund cannot be recorded', async () => {
    const admin = await signInAdmin();
    const student = await fundedStudent();
    const { first } = await publishedCourse();
    await setPolicy(admin, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });
    const sale = await buyLecture(student, first.id);
    setClockTo(Date.parse(sale.postedAt) + 60_000);
    const before = await wallet(student.cookie);
    const ledgerBefore = await reconcile();
    await prisma.$executeRaw`ALTER TABLE refunds ADD CONSTRAINT fail_refund CHECK (false) NOT VALID`;
    try {
      await refund(admin, sale.purchase!.id).expect(500);
      expect(await wallet(student.cookie)).toEqual(before);
      expect(await reconcile()).toEqual(ledgerBefore);
      expect((await checkEligibility(admin, sale.transactionId)).eligible).toBe(
        true,
      );
    } finally {
      await prisma.$executeRaw`ALTER TABLE refunds DROP CONSTRAINT fail_refund`;
    }
    await refund(admin, sale.purchase!.id).expect(200);
    expect((await wallet(student.cookie)).balancePiasters).toBe(30_000);
  });

  it('commits exactly one outcome when settlement competes with a reviewed Refund', async () => {
    const admin = await signInAdmin();
    const student = await fundedStudent();
    const { first, teacherCookie } = await publishedCourse();
    await setPolicy(admin, {
      earningHoldDays: 3,
      refundWatchThresholdPercent: 25,
    });
    const sale = await buyLecture(student, first.id);
    const deadline = new Date(Date.parse(sale.postedAt) + 3 * DAY_MS);
    setClockTo(deadline.getTime() - 1);
    const review = await checkEligibility(admin, sale.transactionId);
    expect(review.eligible).toBe(true);
    // A settlement worker has already reached the hold boundary.
    const [result] = await Promise.all([
      refund(admin, review.purchase.id),
      app.get(EarningsSettlementService).run(deadline),
    ]);
    await app.get(EarningsSettlementService).run(deadline);
    const after = await wallet(student.cookie);
    const dashboard = await http()
      .get('/teacher/dashboard')
      .set('Cookie', teacherCookie)
      .expect(200);
    const { earnings } = teacherDashboardResponseSchema.parse(dashboard.body);
    expect(earnings.pendingPiasters).toBe(0);
    if (result.status === 200) {
      expect(after.balancePiasters).toBe(30_000);
      expect(after.access).toBeUndefined();
      expect(earnings.availablePiasters).toBe(0);
    } else {
      expect(result.status).toBe(409);
      expect(result.body).toMatchObject({ code: 'EARNING_ALREADY_SETTLED' });
      expect(after.balancePiasters).toBe(26_995);
      expect(after.access?.lectureIds).toEqual([first.id]);
      expect(earnings.availablePiasters).toBe(2704);
    }
    await expectReconciledLedger();
  });

  it('refuses to reverse a Purchase whose split no longer matches the immutable sale', async () => {
    const admin = await signInAdmin();
    const student = await fundedStudent();
    const { second, teacher } = await publishedCourse();
    await setPolicy(admin, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });
    const sale = await damagedPurchase(
      prisma,
      app.get(LedgerService),
      student.id,
      teacher.id,
      second.id,
    );
    const before = await wallet(student.cookie);
    expect((await refund(admin, sale.id).expect(409)).body).toMatchObject({
      code: REFUND_ERROR_CODES.SALE_MISMATCH,
    });
    expect(await wallet(student.cookie)).toEqual(before);
  });

  it.each([0, 10_000])(
    'reverses a two-entry sale at %i commission basis points',
    async (commissionRateBps) => {
      const admin = await signInAdmin();
      const student = await fundedStudent();
      const { first } = await publishedCourse();
      await setPolicy(admin, {
        earningHoldDays: 7,
        refundWatchThresholdPercent: 25,
      });
      await http()
        .put('/admin/platform-commission')
        .set('Cookie', admin)
        .send({ commissionRateBps })
        .expect(200);
      const sale = await buyLecture(student, first.id);
      await refund(admin, sale.purchase!.id).expect(200);
      expect((await wallet(student.cookie)).balancePiasters).toBe(30_000);
      await expectReconciledLedger();
    },
  );

  it('returns an eligible Refund to the original Student Wallet after phone release', async () => {
    const admin = await signInAdmin();
    const student = await fundedStudent();
    const { first } = await publishedCourse();
    await setPolicy(admin, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });
    const sale = await buyLecture(student, first.id);
    await client.releasePhone(
      admin,
      () => whatsapp.sendCode.mock.calls.at(-1)![1],
    );
    await refund(admin, sale.purchase!.id).expect(200);
    expect((await wallet(student.cookie)).balancePiasters).toBe(30_000);
    await expectReconciledLedger();
  });

  it('reverses the original accounts even after the Teacher becomes an Admin', async () => {
    const admin = await signInAdmin();
    const student = await fundedStudent();
    const { first } = await publishedCourse();
    await setPolicy(admin, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });
    const sale = await buyLecture(student, first.id);
    await promoteUserToAdmin(prisma, 'teacher@mo3afer.com');
    await refund(admin, sale.purchase!.id).expect(200);
    expect((await wallet(student.cookie)).balancePiasters).toBe(30_000);
    await expectReconciledLedger();
  });

  it('restricts policy configuration and eligibility lookups to Admins and enforces Origin checks', async () => {
    const adminCookie = await signInAdmin();
    const student = await fundedStudent();
    const { teacherCookie, first } = await publishedCourse();
    const sale = await buyLecture(student, first.id);

    // Unauthenticated
    await http().get(POLICY_PATH).expect(401);
    await http()
      .put(POLICY_PATH)
      .send({ earningHoldDays: 7, refundWatchThresholdPercent: 20 })
      .expect(401);
    await http()
      .get(ELIGIBILITY_PATH)
      .query({ receipt: sale.transactionId })
      .expect(401);

    // Student & Teacher forbidden
    for (const cookie of [student.cookie, teacherCookie]) {
      await http().get(POLICY_PATH).set('Cookie', cookie).expect(403);
      await http()
        .put(POLICY_PATH)
        .set('Cookie', cookie)
        .send({ earningHoldDays: 7, refundWatchThresholdPercent: 20 })
        .expect(403);
      await http()
        .get(ELIGIBILITY_PATH)
        .query({ receipt: sale.transactionId })
        .set('Cookie', cookie)
        .expect(403);
    }

    // Untrusted Origin blocked on PUT
    await http()
      .put(POLICY_PATH)
      .set('Cookie', adminCookie)
      .set('Origin', 'https://evil.example')
      .send({ earningHoldDays: 7, refundWatchThresholdPercent: 20 })
      .expect(403);
  });

  it('keeps the 7-day hold default, 3-day minimum, unconfigured watch threshold, and rejects invalid values', async () => {
    const adminCookie = await signInAdmin();

    const initial = await http()
      .get(POLICY_PATH)
      .set('Cookie', adminCookie)
      .expect(200);
    expect(refundPolicySettingsSchema.parse(initial.body)).toEqual({
      earningHoldDays: 7,
      refundWatchThresholdPercent: null,
    });

    for (const invalid of [
      { earningHoldDays: 2, refundWatchThresholdPercent: 20 },
      { earningHoldDays: 0, refundWatchThresholdPercent: 20 },
      { earningHoldDays: -1, refundWatchThresholdPercent: 20 },
      { earningHoldDays: 3.5, refundWatchThresholdPercent: 20 },
      { earningHoldDays: 366, refundWatchThresholdPercent: 20 },
      { earningHoldDays: 7, refundWatchThresholdPercent: 0 },
      { earningHoldDays: 7, refundWatchThresholdPercent: -5 },
      { earningHoldDays: 7, refundWatchThresholdPercent: 101 },
      { earningHoldDays: 7, refundWatchThresholdPercent: 12.5 },
    ]) {
      await http()
        .put(POLICY_PATH)
        .set('Cookie', adminCookie)
        .send(invalid)
        .expect(400);
    }

    expect(
      await setPolicy(adminCookie, {
        earningHoldDays: 3,
        refundWatchThresholdPercent: 1,
      }),
    ).toEqual({
      earningHoldDays: 3,
      refundWatchThresholdPercent: 1,
    });

    expect(
      await setPolicy(adminCookie, {
        earningHoldDays: 14,
        refundWatchThresholdPercent: 100,
      }),
    ).toEqual({
      earningHoldDays: 14,
      refundWatchThresholdPercent: 100,
    });

    expect(
      await setPolicy(adminCookie, {
        earningHoldDays: 7,
        refundWatchThresholdPercent: null,
      }),
    ).toEqual({
      earningHoldDays: 7,
      refundWatchThresholdPercent: null,
    });

    // DB check constraints enforce bounds directly as well.
    await expect(
      prisma.platformSetting.update({
        where: { id: 'default' },
        data: { refundWatchThresholdPercent: 0 },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.platformSetting.update({
        where: { id: 'default' },
        data: { refundWatchThresholdPercent: 101 },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.platformSetting.update({
        where: { id: 'default' },
        data: { earningHoldDays: 366 },
      }),
    ).rejects.toThrow();
  });

  it('refuses to authorize a Refund when the watch threshold is unconfigured while still returning receipt details', async () => {
    const adminCookie = await signInAdmin();
    const student = await fundedStudent();
    const { first, course } = await publishedCourse();
    await addVideo(first.id, 1, { durationSeconds: 100 });
    const sale = await buyLecture(student, first.id);

    setClockTo(Date.parse(sale.postedAt) + 60_000);
    const result = await checkEligibility(adminCookie, sale.transactionId);

    expect(result.eligible).toBe(false);
    expect(result.reasonCode).toBe('WATCH_THRESHOLD_NOT_CONFIGURED');
    expect(result.ineligibilityReasons).toEqual([
      'WATCH_THRESHOLD_NOT_CONFIGURED',
    ]);
    expect(result.purchase.pricePiasters).toBe(3005);
    expect(result.purchase.purchasedAt).toBe(sale.postedAt);
    expect(result.target).toMatchObject({
      type: 'LECTURE',
      id: first.id,
      title: 'السرعة',
      courseId: course.id,
    });
    expect(result.policy.refundWatchThresholdPercent).toBeNull();
    expect(result.watchCoverage.watchedPercent).toBe(0);
  });

  it('evaluates duration-weighted Lecture coverage, replay non-multiplication, exact watch and 3-day boundaries, and mutates nothing', async () => {
    const adminCookie = await signInAdmin();
    const student = await fundedStudent();
    const { teacherCookie, first, course } = await publishedCourse();
    const firstVideo = await addVideo(first.id, 1, { durationSeconds: 100 });
    const secondVideo = await addVideo(first.id, 2, { durationSeconds: 300 });
    // Total duration = 400s (400_000ms). At 25% threshold, boundary is 100_000ms.
    await setPolicy(adminCookie, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });

    const sale = await buyLecture(student, first.id);
    const postedMs = Date.parse(sale.postedAt);
    setClockTo(postedMs + 5_000);

    // Watch 75s of firstVideo (75% >= 70% view threshold -> viewCount = 1),
    // then replay the same 75s in a second session (viewCount = 2).
    const studyBase = `/student/courses/${course.id}/lectures/${first.id}`;
    for (let view = 0; view < 2; view += 1) {
      const started = await http()
        .post(`${studyBase}/items/${firstVideo.item.id}/video/playback`)
        .set('Cookie', student.cookie)
        .expect(200);
      const sessionId = (started.body as { sessionId: string }).sessionId;
      clock.advanceMs(20_000);
      await http()
        .patch(`${studyBase}/items/${firstVideo.item.id}/video/playback`)
        .set('Cookie', student.cookie)
        .send({
          sessionId,
          segments: [{ startMs: 0, endMs: 35_000 }],
        })
        .expect(200);
      clock.advanceMs(22_000);
      await http()
        .patch(`${studyBase}/items/${firstVideo.item.id}/video/playback`)
        .set('Cookie', student.cookie)
        .send({
          sessionId,
          segments: [{ startMs: 35_000, endMs: 75_000 }],
          stop: true,
        })
        .expect(200);
    }

    const firstVideoProgress = await prisma.videoProgress.findUniqueOrThrow({
      where: {
        studentId_videoId: {
          studentId: student.id,
          videoId: firstVideo.video.id,
        },
      },
      select: { viewCount: true },
    });
    expect(firstVideoProgress.viewCount).toBe(2);

    // 75_000 / 400_000 = 18.75% (< 25%), NOT 150_000 / 400_000 = 37.5% from 2 views.
    const afterReplay = await checkEligibility(adminCookie, sale.transactionId);
    expect(afterReplay.eligible).toBe(true);
    expect(afterReplay.reasonCode).toBe('ELIGIBLE');
    expect(afterReplay.watchCoverage).toMatchObject({
      watchedPercent: 18,
      watchedPercentBps: 1875,
      watchedMs: 75_000,
      knownDurationMs: 400_000,
      videoCount: 2,
      missingDurationVideoCount: 0,
      coverageDeterminable: true,
    });

    // Also findable by Purchase ID directly.
    const byPurchaseId = await checkEligibility(adminCookie, sale.purchase!.id);
    expect(byPurchaseId.purchase.receiptTransactionId).toBe(sale.transactionId);

    // Watch up to 99_999ms total (75_000 on video 1 + 24_999 on video 2 = 24.99975% < 25%).
    await prisma.videoProgress.create({
      data: {
        studentId: student.id,
        videoId: secondVideo.video.id,
        segments: [{ startMs: 0, endMs: 24_999 }],
      },
    });

    // Snapshot ledger, Wallet, Teacher Earnings, and Entitlement before checking boundaries.
    const ledgerBefore = await reconcile();
    const walletBefore = studentWalletSchema.parse(
      (await client.wallet(student.cookie).expect(200)).body,
    );
    const teacherBefore = teacherDashboardResponseSchema.parse(
      (
        await http()
          .get('/teacher/dashboard')
          .set('Cookie', teacherCookie)
          .expect(200)
      ).body,
    );
    const entitlementBefore = await prisma.entitlement.findUniqueOrThrow({
      where: { id: sale.purchase!.entitlementId },
    });

    // 1ms before 3-day boundary and 1ms below 25% watch boundary -> ELIGIBLE.
    setClockTo(postedMs + 3 * DAY_MS - 1);
    const justInside = await checkEligibility(adminCookie, sale.transactionId);
    expect(justInside.eligible).toBe(true);
    expect(justInside.reasonCode).toBe('ELIGIBLE');
    expect(justInside.purchase.withinRefundWindow).toBe(true);
    expect(justInside.watchCoverage.watchedPercent).toBe(24);
    expect(justInside.watchCoverage.watchedPercentBps).toBe(2499);

    // Exact 3-day boundary (postedAt + 72h) -> REFUND_WINDOW_EXPIRED.
    setClockTo(postedMs + 3 * DAY_MS);
    const atDeadline = await checkEligibility(adminCookie, sale.transactionId);
    expect(atDeadline.eligible).toBe(false);
    expect(atDeadline.purchase.withinRefundWindow).toBe(false);
    expect(atDeadline.reasonCode).toBe('REFUND_WINDOW_EXPIRED');

    // Back inside 3-day window, watch 1 more ms -> exact 100_000 / 400_000 = 25% -> WATCH_THRESHOLD_REACHED.
    setClockTo(postedMs + DAY_MS);
    await prisma.videoProgress.update({
      where: {
        studentId_videoId: {
          studentId: student.id,
          videoId: secondVideo.video.id,
        },
      },
      data: { segments: [{ startMs: 0, endMs: 25_000 }] },
    });
    const atWatchBoundary = await checkEligibility(
      adminCookie,
      sale.transactionId,
    );
    expect(atWatchBoundary.eligible).toBe(false);
    expect(atWatchBoundary.reasonCode).toBe('WATCH_THRESHOLD_REACHED');
    expect(atWatchBoundary.watchCoverage.watchedPercent).toBe(25);
    expect(atWatchBoundary.watchCoverage.watchedPercentBps).toBe(2500);

    // Verify zero side-effects to Wallet, Earnings, Ledger, or Entitlement.
    expect(await reconcile()).toEqual(ledgerBefore);
    await client.wallet(student.cookie).expect(200, walletBefore);
    const teacherAfter = teacherDashboardResponseSchema.parse(
      (
        await http()
          .get('/teacher/dashboard')
          .set('Cookie', teacherCookie)
          .expect(200)
      ).body,
    );
    expect(teacherAfter.earnings).toEqual(teacherBefore.earnings);
    const entitlementAfter = await prisma.entitlement.findUniqueOrThrow({
      where: { id: sale.purchase!.entitlementId },
    });
    expect(entitlementAfter).toEqual(entitlementBefore);
  });

  it('resolves live Package membership and excludes Free Previews and unpublished drafts without progress', async () => {
    const adminCookie = await signInAdmin();
    const student = await fundedStudent();
    const { course, section, first, second } = await publishedCourse();
    const v1 = await addVideo(first.id, 1, { durationSeconds: 100 });
    await addVideo(second.id, 1, { durationSeconds: 100 });

    const freePreview = await prisma.lecture.create({
      data: {
        sectionId: section.id,
        title: 'معاينة مجانية',
        sortOrder: 3,
        isFree: true,
        pricePiasters: null,
        isPublished: true,
      },
    });
    await addVideo(freePreview.id, 1, { durationSeconds: 200 });

    const unpublished = await prisma.lecture.create({
      data: {
        sectionId: section.id,
        title: 'مسودة غير منشورة',
        sortOrder: 4,
        isFree: false,
        pricePiasters: 3005,
        isPublished: false,
      },
    });
    await addVideo(unpublished.id, 1, { durationSeconds: 200 });

    const pkg = await prisma.package.create({
      data: {
        courseId: course.id,
        name: 'باقة شهر نوفمبر',
        pricePiasters: 5000,
        lectures: { create: [{ lectureId: first.id }] },
      },
    });

    await setPolicy(adminCookie, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });

    const sale = await buyPackage(student, {
      id: pkg.id,
      pricePiasters: 5000,
      lectureIds: [first.id],
    });
    setClockTo(Date.parse(sale.postedAt) + 60_000);

    // Watch 30s of Lecture 1 (30% >= 25%) -> ineligible.
    await prisma.videoProgress.create({
      data: {
        studentId: student.id,
        videoId: v1.video.id,
        segments: [{ startMs: 0, endMs: 30_000 }],
      },
    });
    const beforeAdd = await checkEligibility(adminCookie, sale.transactionId);
    expect(beforeAdd.eligible).toBe(false);
    expect(beforeAdd.reasonCode).toBe('WATCH_THRESHOLD_REACHED');
    expect(beforeAdd.target).toMatchObject({
      type: 'PACKAGE',
      id: pkg.id,
      lectureCount: 1,
    });
    expect(beforeAdd.watchCoverage.watchedPercent).toBe(30);

    // Add Free Preview and unpublished Lecture to Package -> must NOT dilute coverage.
    await prisma.packageLecture.createMany({
      data: [
        { packageId: pkg.id, lectureId: freePreview.id },
        { packageId: pkg.id, lectureId: unpublished.id },
      ],
    });
    const withNonPaidMembers = await checkEligibility(
      adminCookie,
      sale.transactionId,
    );
    expect(withNonPaidMembers.target.lectureCount).toBe(1);
    expect(withNonPaidMembers.watchCoverage.knownDurationMs).toBe(100_000);
    expect(withNonPaidMembers.eligible).toBe(false);

    // Add paid published Lecture 2 (100s) -> live Package total becomes 200s -> 30s/200s = 15% < 25% -> ELIGIBLE!
    await prisma.packageLecture.create({
      data: { packageId: pkg.id, lectureId: second.id },
    });
    const afterAdd = await checkEligibility(adminCookie, sale.transactionId);
    expect(afterAdd.eligible).toBe(true);
    expect(afterAdd.reasonCode).toBe('ELIGIBLE');
    expect(afterAdd.target.lectureCount).toBe(2);
    expect(afterAdd.watchCoverage).toMatchObject({
      watchedMs: 30_000,
      knownDurationMs: 200_000,
      watchedPercent: 15,
      watchedPercentBps: 1500,
    });
  });

  it('counts shared progress across overlapping access and excludes Content Code redemptions', async () => {
    const adminCookie = await signInAdmin();
    const student = await fundedStudent();
    const { teacher, teacherCookie, course, first, second } =
      await publishedCourse();
    const v1 = await addVideo(first.id, 1, { durationSeconds: 100 });
    await addVideo(second.id, 1, { durationSeconds: 100 });

    // Fund Teacher available earnings so they can issue a Content Code batch.
    await app.get(LedgerService).post('أرباح متاحة', [
      {
        kind: 'TEACHER_PENDING',
        userId: teacher.id,
        amountPiasters: asPiasters(-5000),
      },
      {
        kind: 'TEACHER_AVAILABLE',
        userId: teacher.id,
        amountPiasters: asPiasters(5000),
      },
    ]);

    const batchRes = await http()
      .post('/teacher/content-code-batches')
      .set('Cookie', teacherCookie)
      .send({
        requestId: randomUUID(),
        targetType: 'LECTURE',
        targetId: first.id,
        pricePiasters: 3005,
        quantity: 1,
        expiresOn: '2027-06-30',
        commissionRateBps: 1000,
      })
      .expect(201);
    const batch = contentCodeBatchSchema.parse(batchRes.body);
    const contentCode = batch.codes[0].code;

    // Student redeems the Content Code for Lecture 1 and watches 60s (60%).
    await http()
      .post('/student/content-codes/redeem')
      .set('Cookie', student.cookie)
      .send({ code: contentCode, expectedUserId: student.id })
      .expect(201);
    await prisma.videoProgress.create({
      data: {
        studentId: student.id,
        videoId: v1.video.id,
        segments: [{ startMs: 0, endMs: 60_000 }],
      },
    });

    const codeEntitlement = await prisma.entitlement.findUniqueOrThrow({
      where: { contentCode },
      select: { id: true },
    });
    const batchRecord = await prisma.contentCodeBatch.findUniqueOrThrow({
      where: { id: batch.id },
      select: { transactionId: true },
    });

    // Exclude Content Code redemption whether looked up by code, Entitlement ID, or batch transaction ID.
    for (const key of [
      contentCode,
      codeEntitlement.id,
      batchRecord.transactionId!,
    ]) {
      const res = await http()
        .get(ELIGIBILITY_PATH)
        .query({ receipt: key })
        .set('Cookie', adminCookie)
        .expect(409);
      expect((res.body as { code: string }).code).toBe(
        REFUND_ERROR_CODES.CONTENT_CODE_NOT_REFUNDABLE,
      );
    }

    // Student now buys a Package containing Lecture 1 (overlapped) + Lecture 2.
    const pkg = await prisma.package.create({
      data: {
        courseId: course.id,
        name: 'باقة الحركة الكاملة',
        pricePiasters: 5000,
        lectures: {
          create: [{ lectureId: first.id }, { lectureId: second.id }],
        },
      },
    });
    await setPolicy(adminCookie, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });
    const pkgSale = await buyPackage(student, {
      id: pkg.id,
      pricePiasters: 5000,
      lectureIds: [first.id, second.id],
      overlapLectureIds: [first.id],
    });
    setClockTo(Date.parse(pkgSale.postedAt) + 60_000);

    // Shared VideoProgress on Lecture 1 (60s / 200s = 30% >= 25%) counts and overlap is surfaced.
    const eligibility = await checkEligibility(
      adminCookie,
      pkgSale.transactionId,
    );
    expect(eligibility.eligible).toBe(false);
    expect(eligibility.reasonCode).toBe('WATCH_THRESHOLD_REACHED');
    expect(eligibility.watchCoverage).toMatchObject({
      watchedMs: 60_000,
      knownDurationMs: 200_000,
      watchedPercent: 30,
      hasOverlappingAccess: true,
      overlappingLectureCount: 1,
    });
  });

  it('handles missing Video durations safely and ignores non-READY draft Videos without progress', async () => {
    const adminCookie = await signInAdmin();
    const student = await fundedStudent();
    const { first } = await publishedCourse();
    const knownVideo = await addVideo(first.id, 1, { durationSeconds: 100 });
    const missingDurationVideo = await addVideo(first.id, 2, {
      durationSeconds: null,
      status: 'READY',
    });
    await addVideo(first.id, 3, { durationSeconds: null, status: 'UPLOADING' });
    await addVideo(first.id, 4, { durationSeconds: null, status: 'FAILED' });

    await setPolicy(adminCookie, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });
    const sale = await buyLecture(student, first.id);
    setClockTo(Date.parse(sale.postedAt) + 60_000);

    // With 0 watched across all Videos, coverage is provably 0% (non-READY drafts excluded).
    const unwatched = await checkEligibility(adminCookie, sale.transactionId);
    expect(unwatched.eligible).toBe(true);
    expect(unwatched.watchCoverage).toMatchObject({
      watchedPercent: 0,
      watchedPercentBps: 0,
      videoCount: 2,
      missingDurationVideoCount: 1,
      coverageDeterminable: true,
    });

    // Watching any portion of the known-duration Video while a sibling READY Video lacks duration -> fail-closed.
    await prisma.videoProgress.create({
      data: {
        studentId: student.id,
        videoId: knownVideo.video.id,
        segments: [{ startMs: 0, endMs: 5_000 }],
      },
    });
    const partialKnown = await checkEligibility(
      adminCookie,
      sale.transactionId,
    );
    expect(partialKnown.eligible).toBe(false);
    expect(partialKnown.reasonCode).toBe('MISSING_VIDEO_DURATION');
    expect(partialKnown.watchCoverage).toMatchObject({
      watchedPercent: null,
      watchedPercentBps: null,
      watchedMs: 5_000,
      missingDurationVideoCount: 1,
      coverageDeterminable: false,
    });

    // Watching directly on the missing-duration Video also fails closed.
    await prisma.videoProgress.deleteMany({
      where: { studentId: student.id },
    });
    await prisma.videoProgress.create({
      data: {
        studentId: student.id,
        videoId: missingDurationVideo.video.id,
        segments: [{ startMs: 0, endMs: 10_000 }],
      },
    });
    const watchedMissing = await checkEligibility(
      adminCookie,
      sale.transactionId,
    );
    expect(watchedMissing.eligible).toBe(false);
    expect(watchedMissing.reasonCode).toBe('MISSING_VIDEO_DURATION');
    expect(watchedMissing.watchCoverage.watchedPercent).toBeNull();
  });

  it('excludes already-refunded Purchases, unknown receipts, and applies Earning hold changes to the next settlement run', async () => {
    const adminCookie = await signInAdmin();
    const student = await fundedStudent(20_000);
    const { teacher, first, second } = await publishedCourse();
    await addVideo(first.id, 1, { durationSeconds: 100 });
    await addVideo(second.id, 1, { durationSeconds: 100 });

    // Unknown receipt & non-Purchase Wallet Top-Up transaction -> 404 PURCHASE_NOT_FOUND.
    for (const unknown of [randomUUID(), 'NO-SUCH-CODE']) {
      const res = await http()
        .get(ELIGIBILITY_PATH)
        .query({ receipt: unknown })
        .set('Cookie', adminCookie)
        .expect(404);
      expect((res.body as { code: string }).code).toBe(
        REFUND_ERROR_CODES.PURCHASE_NOT_FOUND,
      );
    }

    await setPolicy(adminCookie, {
      earningHoldDays: 7,
      refundWatchThresholdPercent: 25,
    });

    const sale1 = await buyLecture(student, first.id);
    const sale1PostedMs = Date.parse(sale1.postedAt);
    const settlement = app.get(EarningsSettlementService);

    // At 4 days under default 7-day hold, Earning stays pending.
    await settlement.run(new Date(sale1PostedMs + 4 * DAY_MS));
    expect(await reconcile()).toContainEqual(
      expect.objectContaining({
        kind: 'TEACHER_PENDING',
        user_id: teacher.id,
        net_piasters: 2704n,
      }),
    );

    // Admin shortens Earning hold to 4 days via API -> next settlement run settles sale1!
    await setPolicy(adminCookie, {
      earningHoldDays: 4,
      refundWatchThresholdPercent: 25,
    });
    await settlement.run(new Date(sale1PostedMs + 4 * DAY_MS));
    const afterSettle = await reconcile();
    expect(afterSettle.filter((r) => r.valid === false)).toEqual([]);
    expect(afterSettle).toContainEqual(
      expect.objectContaining({
        kind: 'TEACHER_AVAILABLE',
        user_id: teacher.id,
        net_piasters: 2704n,
      }),
    );

    // Settled Earning is excluded from Refund eligibility even if clock is within 3 days.
    setClockTo(sale1PostedMs + DAY_MS);
    const settledCheck = await checkEligibility(
      adminCookie,
      sale1.transactionId,
    );
    expect(settledCheck.eligible).toBe(false);
    expect(settledCheck.reasonCode).toBe('EARNING_ALREADY_SETTLED');
    expect(settledCheck.purchase.earningSettled).toBe(true);
    expect(settledCheck.purchase.settledAt).not.toBeNull();
    await refund(adminCookie, settledCheck.purchase.id).expect(409);

    // Raising Earning hold from 4 to 10 days delays settlement of a new Purchase past day 5 until day 10.
    const sale2 = await buyLecture(student, second.id);
    const sale2PostedMs = Date.parse(sale2.postedAt);
    await setPolicy(adminCookie, {
      earningHoldDays: 10,
      refundWatchThresholdPercent: 25,
    });
    await settlement.run(new Date(sale2PostedMs + 5 * DAY_MS));
    expect(await reconcile()).toContainEqual(
      expect.objectContaining({
        kind: 'TEACHER_PENDING',
        user_id: teacher.id,
        net_piasters: 2704n,
      }),
    );

    setClockTo(sale2PostedMs + DAY_MS);
    await refund(adminCookie, sale2.purchase!.id).expect(200);
    const refundedCheck = await checkEligibility(
      adminCookie,
      sale2.transactionId,
    );
    expect(refundedCheck.eligible).toBe(false);
    expect(refundedCheck.reasonCode).toBe('ALREADY_REFUNDED');
    expect(refundedCheck.purchase.status).toBe('REFUNDED');
  });
});
