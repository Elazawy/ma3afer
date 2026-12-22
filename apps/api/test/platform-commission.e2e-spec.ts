import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  asPiasters,
  contentCodeBatchSchema,
  platformCommissionSettingsSchema,
  teacherDashboardResponseSchema,
  teacherPlatformCommissionResponseSchema,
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
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

const COMMISSION_PATH = '/admin/platform-commission';

describe('Admin Platform Commission rates (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let client: ReturnType<typeof studentClient>;
  let prisma: PrismaService;
  const google = new FakeGoogleOAuthClient();
  const whatsapp = {
    sendCode: jest
      .fn<Promise<void>, [string, string]>()
      .mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    app = await createTestApp({
      googleOAuthClient: google,
      clock: new FakeClock(new Date('2026-12-20T12:00:00.000Z')),
      whatsapp,
    });
    client = studentClient(app, google);
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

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

  async function approvedTeacher(
    name: string,
    options: {
      withProfile?: boolean;
      bio?: string | null;
      introVideoUrl?: string | null;
      prices?: [number, number];
    } = {},
  ) {
    const cookie = await client.signIn(name);
    const teacher = await prisma.user.update({
      where: { email: `${name}@mo3afer.com` },
      data: {
        role: 'TEACHER',
        displayName: `أ. ${name}`,
        onboardingCompletedAt: new Date(),
        ...(options.withProfile === false
          ? {}
          : {
              teacherProfile: {
                create: {
                  bio: options.bio ?? null,
                  introVideoUrl: options.introVideoUrl ?? null,
                },
              },
            }),
        teacherApplication: {
          create: {
            status: 'APPROVED',
            reviewedAt: new Date('2026-12-18T10:00:00.000Z'),
          },
        },
      },
    });
    const subject = await prisma.subject.create({
      data: { slug: `physics-${name}`, nameAr: 'الفيزياء', sortOrder: 1 },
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
    const [firstPrice, secondPrice] = options.prices ?? [3005, 3005];
    const section = await prisma.section.create({
      data: {
        courseId: course.id,
        title: 'الحركة',
        sortOrder: 1,
        lectures: {
          create: [
            { title: 'السرعة', sortOrder: 1, pricePiasters: firstPrice },
            { title: 'العجلة', sortOrder: 2, pricePiasters: secondPrice },
          ],
        },
      },
      include: { lectures: { orderBy: { sortOrder: 'asc' } } },
    });
    const pkg = await prisma.package.create({
      data: {
        courseId: course.id,
        name: 'باقة الحركة',
        pricePiasters: 4005,
        lectures: {
          create: [{ lectureId: section.lectures[0].id }],
        },
      },
    });
    return {
      teacher,
      cookie,
      course,
      first: section.lectures[0],
      second: section.lectures[1],
      pkg,
    };
  }

  function reconcile() {
    return prisma.$queryRawUnsafe<
      {
        scope: string;
        kind: string | null;
        user_id: string | null;
        net_piasters: bigint;
        valid: boolean | null;
        commission_rate_bps: number | null;
      }[]
    >(readFileSync(join(__dirname, '../prisma/reconcile-ledger.sql'), 'utf8'));
  }

  async function assertReconciled() {
    const rows = await reconcile();
    expect(rows.filter((row) => row.valid === false)).toEqual([]);
    expect(rows.find((row) => row.scope === 'total')).toMatchObject({
      net_piasters: 0n,
      valid: true,
    });
    return rows;
  }

  it('enforces Admin authorization, origin checks, strict validation, and preserves Teacher profiles', async () => {
    const adminCookie = await signInAdmin();
    const student = await client.student('student');
    const withoutProfile = await approvedTeacher('no-profile', {
      withProfile: false,
    });
    const withProfile = await approvedTeacher('with-profile', {
      bio: 'نبذة عن المعلم',
      introVideoUrl: 'https://video.example.com/intro',
    });

    // Unapproved Teacher applicant
    await client.signIn('applicant');
    const applicant = await prisma.user.update({
      where: { email: 'applicant@mo3afer.com' },
      data: {
        role: 'TEACHER',
        teacherApplication: { create: { status: 'SUBMITTED' } },
      },
    });

    const teacherPath = (id: string) => `${COMMISSION_PATH}/teachers/${id}`;

    // Unauthenticated -> 401
    await http().get(COMMISSION_PATH).expect(401);
    await http()
      .put(COMMISSION_PATH)
      .send({ commissionRateBps: 1200 })
      .expect(401);
    await http()
      .put(teacherPath(withoutProfile.teacher.id))
      .send({ commissionRateBps: 500 })
      .expect(401);

    // Non-Admin (Student and Teacher) -> 403
    for (const cookie of [student.cookie, withoutProfile.cookie]) {
      await http().get(COMMISSION_PATH).set('Cookie', cookie).expect(403);
      await http()
        .put(COMMISSION_PATH)
        .set('Cookie', cookie)
        .send({ commissionRateBps: 1200 })
        .expect(403);
      await http()
        .put(teacherPath(withoutProfile.teacher.id))
        .set('Cookie', cookie)
        .send({ commissionRateBps: 500 })
        .expect(403);
    }

    // Untrusted Origin -> 403 on PUT
    await http()
      .put(COMMISSION_PATH)
      .set('Cookie', adminCookie)
      .set('Origin', 'https://untrusted.example')
      .send({ commissionRateBps: 1200 })
      .expect(403);
    await http()
      .put(teacherPath(withoutProfile.teacher.id))
      .set('Cookie', adminCookie)
      .set('Origin', 'https://untrusted.example')
      .send({ commissionRateBps: 500 })
      .expect(403);

    // Invalid payloads -> 400
    for (const invalidGlobal of [
      { commissionRateBps: -1 },
      { commissionRateBps: 10001 },
      { commissionRateBps: 12.5 },
      { commissionRateBps: '1000' },
      { commissionRateBps: null },
      {},
      { commissionRateBps: 1000, extra: true },
    ]) {
      await http()
        .put(COMMISSION_PATH)
        .set('Cookie', adminCookie)
        .send(invalidGlobal)
        .expect(400);
    }

    for (const invalidTeacher of [
      { commissionRateBps: -1 },
      { commissionRateBps: 10001 },
      { commissionRateBps: 12.5 },
      { commissionRateBps: '0' },
      {},
      { commissionRateBps: 0, extra: true },
    ]) {
      await http()
        .put(teacherPath(withoutProfile.teacher.id))
        .set('Cookie', adminCookie)
        .send(invalidTeacher)
        .expect(400);
    }

    // Invalid UUID -> 400
    await http()
      .put(teacherPath('not-a-uuid'))
      .set('Cookie', adminCookie)
      .send({ commissionRateBps: 500 })
      .expect(400);

    // Unknown user, Student, Admin -> 404
    const adminUser = await prisma.user.findUniqueOrThrow({
      where: { email: 'admin@mo3afer.com' },
    });
    for (const badId of [randomUUID(), student.id, adminUser.id]) {
      await http()
        .put(teacherPath(badId))
        .set('Cookie', adminCookie)
        .send({ commissionRateBps: 500 })
        .expect(404);
    }

    // Unapproved Teacher applicant -> 409
    await http()
      .put(teacherPath(applicant.id))
      .set('Cookie', adminCookie)
      .send({ commissionRateBps: 500 })
      .expect(409);

    // Initial GET: Cache-Control private, no-store; lists only approved Teachers
    const initial = platformCommissionSettingsSchema.parse(
      (
        await http()
          .get(COMMISSION_PATH)
          .set('Cookie', adminCookie)
          .expect('Cache-Control', 'private, no-store')
          .expect(200)
      ).body,
    );
    expect(initial.globalCommissionRateBps).toBe(1000);
    expect(initial.teachers.map((t) => t.id).sort()).toEqual(
      [withoutProfile.teacher.id, withProfile.teacher.id].sort(),
    );

    // Clearing an already-absent override on a Teacher without a teacher_profiles row succeeds idempotently
    const clearedEmpty = teacherPlatformCommissionResponseSchema.parse(
      (
        await http()
          .put(teacherPath(withoutProfile.teacher.id))
          .set('Cookie', adminCookie)
          .expect('Cache-Control', 'private, no-store')
          .send({ commissionRateBps: null })
          .expect(200)
      ).body,
    );
    expect(clearedEmpty).toMatchObject({
      globalCommissionRateBps: 1000,
      teacher: {
        id: withoutProfile.teacher.id,
        overrideCommissionRateBps: null,
        effectiveCommissionRateBps: 1000,
      },
    });

    // Setting a 0% override on a Teacher without a teacher_profiles row creates it and distinguishes 0 from null
    const zeroOverride = teacherPlatformCommissionResponseSchema.parse(
      (
        await http()
          .put(teacherPath(withoutProfile.teacher.id))
          .set('Cookie', adminCookie)
          .send({ commissionRateBps: 0 })
          .expect(200)
      ).body,
    );
    expect(zeroOverride.teacher).toMatchObject({
      overrideCommissionRateBps: 0,
      effectiveCommissionRateBps: 0,
    });

    // Setting, changing, and clearing an override preserves bio & introVideoUrl
    await http()
      .put(teacherPath(withProfile.teacher.id))
      .set('Cookie', adminCookie)
      .send({ commissionRateBps: 1500 })
      .expect(200);
    await http()
      .put(teacherPath(withProfile.teacher.id))
      .set('Cookie', adminCookie)
      .send({ commissionRateBps: null })
      .expect(200);

    const profileRow = await prisma.teacherProfile.findUniqueOrThrow({
      where: { userId: withProfile.teacher.id },
    });
    expect(profileRow.bio).toBe('نبذة عن المعلم');
    expect(profileRow.introVideoUrl).toBe('https://video.example.com/intro');
    expect(profileRow.commissionRateBps).toBeNull();
  });

  it('exercises two Teachers, rounding, zero and full commission, override removal, stale batch confirmation, and reconciliation', async () => {
    const adminCookie = await signInAdmin();
    const teacherA = await approvedTeacher('teacher-a');
    const teacherB = await approvedTeacher('teacher-b');
    const student = await fundedStudent(30_000);

    const setGlobal = (commissionRateBps: number) =>
      http()
        .put(COMMISSION_PATH)
        .set('Cookie', adminCookie)
        .send({ commissionRateBps });
    const setOverride = (teacherId: string, commissionRateBps: number | null) =>
      http()
        .put(`${COMMISSION_PATH}/teachers/${teacherId}`)
        .set('Cookie', adminCookie)
        .send({ commissionRateBps });
    const buyLecture = (lectureId: string, pricePiasters = 3005) =>
      http()
        .post('/student/lecture-purchases')
        .set('Cookie', student.cookie)
        .send({ lectureId, pricePiasters, expectedUserId: student.id });
    const buyPackage = (
      packageId: string,
      lectureIds: string[],
      overlapLectureIds: string[] = [],
    ) =>
      http()
        .post('/student/package-purchases')
        .set('Cookie', student.cookie)
        .send({
          packageId,
          pricePiasters: 4005,
          expectedUserId: student.id,
          lectureIds,
          overlapLectureIds,
        });
    const listBatches = (cookie: string) =>
      http().get('/teacher/content-code-batches').set('Cookie', cookie);
    const issueBatch = (
      cookie: string,
      input: {
        targetId: string;
        quantity: number;
        commissionRateBps: number;
        pricePiasters?: number;
      },
    ) =>
      http()
        .post('/teacher/content-code-batches')
        .set('Cookie', cookie)
        .send({
          requestId: randomUUID(),
          targetType: 'LECTURE',
          targetId: input.targetId,
          pricePiasters: input.pricePiasters ?? 3005,
          quantity: input.quantity,
          commissionRateBps: input.commissionRateBps,
          expiresOn: '2027-01-01',
        });

    // Phase 1: Default global 10% (1000 bps) with half-up tie rounding
    await buyLecture(teacherA.first.id).expect(200); // 3005 * 10% = 300.5 -> 301 commission, 2704 earning
    await buyPackage(teacherB.pkg.id, [teacherB.first.id]).expect(200); // 4005 * 10% = 400.5 -> 401 commission, 3604 earning

    const phase1Rows = await assertReconciled();
    expect(phase1Rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'PLATFORM_REVENUE',
          net_piasters: 702n,
        }),
        expect.objectContaining({
          kind: 'TEACHER_PENDING',
          user_id: teacherA.teacher.id,
          net_piasters: 2704n,
        }),
        expect.objectContaining({
          kind: 'TEACHER_PENDING',
          user_id: teacherB.teacher.id,
          net_piasters: 3604n,
        }),
      ]),
    );

    // Phase 2: Admin sets global to 12.34% (1234 bps) and gives Teacher A a 0% override
    const afterGlobal = platformCommissionSettingsSchema.parse(
      (await setGlobal(1234).expect(200)).body,
    );
    expect(afterGlobal.globalCommissionRateBps).toBe(1234);

    const afterTeacherA = teacherPlatformCommissionResponseSchema.parse(
      (await setOverride(teacherA.teacher.id, 0).expect(200)).body,
    );
    expect(afterTeacherA).toMatchObject({
      globalCommissionRateBps: 1234,
      teacher: {
        id: teacherA.teacher.id,
        overrideCommissionRateBps: 0,
        effectiveCommissionRateBps: 0,
      },
    });

    const snapshot = platformCommissionSettingsSchema.parse(
      (await http().get(COMMISSION_PATH).set('Cookie', adminCookie).expect(200))
        .body,
    );
    expect(
      snapshot.teachers.find((t) => t.id === teacherA.teacher.id),
    ).toMatchObject({
      overrideCommissionRateBps: 0,
      effectiveCommissionRateBps: 0,
    });
    expect(
      snapshot.teachers.find((t) => t.id === teacherB.teacher.id),
    ).toMatchObject({
      overrideCommissionRateBps: null,
      effectiveCommissionRateBps: 1234,
    });

    // Settlement preserves Phase 1 recorded pending Earnings (2704 and 3604)
    await app
      .get(EarningsSettlementService)
      .run(new Date('2027-01-10T00:00:00.000Z'));
    await assertReconciled();

    // Phase 3: Stale batch preview for Teacher B, 100% commission on Teacher B, 0% commission on Teacher A
    const workspaceBBefore = (await listBatches(teacherB.cookie).expect(200))
      .body as { commissionRateBps: number; availablePiasters: number };
    expect(workspaceBBefore.commissionRateBps).toBe(1234);
    expect(workspaceBBefore.availablePiasters).toBe(3604);

    // Admin gives Teacher B 100% (10000 bps) override while preview is open
    await setOverride(teacherB.teacher.id, 10000).expect(200);

    // Stale confirmation at 1234 bps is rejected with 409 OFFER_CHANGED
    await issueBatch(teacherB.cookie, {
      targetId: teacherB.first.id,
      quantity: 1,
      commissionRateBps: 1234,
    })
      .expect(409)
      .expect(({ body }) => {
        expect(body).toMatchObject({ code: 'OFFER_CHANGED' });
      });

    // Teacher B reviews updated 100% rate and confirms batch (3005 * 1 @ 100% = 3005)
    expect((await listBatches(teacherB.cookie).expect(200)).body).toMatchObject(
      { commissionRateBps: 10000, availablePiasters: 3604 },
    );
    const fullBatch = contentCodeBatchSchema.parse(
      (
        await issueBatch(teacherB.cookie, {
          targetId: teacherB.first.id,
          quantity: 1,
          commissionRateBps: 10000,
        }).expect(201)
      ).body,
    );
    expect(fullBatch).toMatchObject({
      commissionRateBps: 10000,
      commissionPiasters: 3005,
    });

    // Teacher B Lecture Purchase at 100% -> 3005 commission, 0 earning (no zero-value pending leg)
    await buyLecture(teacherB.second.id).expect(200);

    // Teacher A Package Purchase at 0% -> 0 commission, 4005 earning (no zero-value revenue leg)
    await buyPackage(
      teacherA.pkg.id,
      [teacherA.first.id],
      [teacherA.first.id],
    ).expect(200);

    // Teacher A Content Code batch at 0% -> 0 commission, no Ledger Transaction posted
    const zeroBatch = contentCodeBatchSchema.parse(
      (
        await issueBatch(teacherA.cookie, {
          targetId: teacherA.first.id,
          quantity: 2,
          commissionRateBps: 0,
        }).expect(201)
      ).body,
    );
    expect(zeroBatch).toMatchObject({
      commissionRateBps: 0,
      commissionPiasters: 0,
    });

    const phase3Rows = await assertReconciled();
    expect(phase3Rows).toContainEqual(
      expect.objectContaining({
        scope: 'batch',
        kind: 'CONTENT_CODE',
        user_id: teacherA.teacher.id,
        commission_rate_bps: 0,
        valid: true,
      }),
    );

    // Phase 4: Global changes to 7.75% (775 bps); Teacher A's 0% override stays 0%; clearing overrides restores 7.75%
    expect((await listBatches(teacherA.cookie).expect(200)).body).toMatchObject(
      { commissionRateBps: 0 },
    );
    const afterSecondGlobal = platformCommissionSettingsSchema.parse(
      (await setGlobal(775).expect(200)).body,
    );
    expect(
      afterSecondGlobal.teachers.find((t) => t.id === teacherA.teacher.id),
    ).toMatchObject({
      overrideCommissionRateBps: 0,
      effectiveCommissionRateBps: 0,
    });
    expect(
      afterSecondGlobal.teachers.find((t) => t.id === teacherB.teacher.id),
    ).toMatchObject({
      overrideCommissionRateBps: 10000,
      effectiveCommissionRateBps: 10000,
    });

    // Clear both overrides -> both restore current global 775 bps
    expect(
      (await setOverride(teacherB.teacher.id, null).expect(200)).body,
    ).toMatchObject({
      globalCommissionRateBps: 775,
      teacher: {
        overrideCommissionRateBps: null,
        effectiveCommissionRateBps: 775,
      },
    });
    expect(
      (await setOverride(teacherA.teacher.id, null).expect(200)).body,
    ).toMatchObject({
      globalCommissionRateBps: 775,
      teacher: {
        overrideCommissionRateBps: null,
        effectiveCommissionRateBps: 775,
      },
    });

    // Stale 0% batch preview for Teacher A is rejected after override removal
    await issueBatch(teacherA.cookie, {
      targetId: teacherA.first.id,
      quantity: 2,
      commissionRateBps: 0,
    })
      .expect(409)
      .expect(({ body }) => {
        expect(body).toMatchObject({ code: 'OFFER_CHANGED' });
      });

    // Teacher A refreshes to 775 bps and confirms: 3005 * 2 * 775 / 10000 = 465.775 -> 466
    expect((await listBatches(teacherA.cookie).expect(200)).body).toMatchObject(
      { commissionRateBps: 775, availablePiasters: 2704 },
    );
    const restoredBatch = contentCodeBatchSchema.parse(
      (
        await issueBatch(teacherA.cookie, {
          targetId: teacherA.first.id,
          quantity: 2,
          commissionRateBps: 775,
        }).expect(201)
      ).body,
    );
    expect(restoredBatch).toMatchObject({
      commissionRateBps: 775,
      commissionPiasters: 466,
    });

    // Future Purchase on Teacher A Lecture 2 uses restored global 775 bps: 3005 * 775 / 10000 = 232.8875 -> 233 commission, 2772 earning
    await buyLecture(teacherA.second.id).expect(200);

    // Verify Teacher A dashboard preserves all historical sales & exact balances
    const dashboardA = teacherDashboardResponseSchema.parse(
      (
        await http()
          .get('/teacher/dashboard')
          .set('Cookie', teacherA.cookie)
          .expect(200)
      ).body,
    );
    expect(dashboardA.earnings).toMatchObject({
      availablePiasters: 2238, // 2704 - 466
      pendingPiasters: 6777, // 4005 + 2772
      batchDeductionsPiasters: 466,
    });
    expect(
      dashboardA.earnings.sales.map((s) => ({
        targetType: s.targetType,
        commissionRateBps: s.commissionRateBps,
        commissionPiasters: s.commissionPiasters,
        earningPiasters: s.earningPiasters,
      })),
    ).toEqual(
      expect.arrayContaining([
        {
          targetType: 'LECTURE',
          commissionRateBps: 1000,
          commissionPiasters: 301,
          earningPiasters: 2704,
        },
        {
          targetType: 'PACKAGE',
          commissionRateBps: 0,
          commissionPiasters: 0,
          earningPiasters: 4005,
        },
        {
          targetType: 'LECTURE',
          commissionRateBps: 775,
          commissionPiasters: 233,
          earningPiasters: 2772,
        },
      ]),
    );

    // Verify Teacher B dashboard preserves Phase 1 (10%) and Phase 3 (100%) sales
    const dashboardB = teacherDashboardResponseSchema.parse(
      (
        await http()
          .get('/teacher/dashboard')
          .set('Cookie', teacherB.cookie)
          .expect(200)
      ).body,
    );
    expect(dashboardB.earnings).toMatchObject({
      availablePiasters: 599, // 3604 - 3005
      pendingPiasters: 0,
      batchDeductionsPiasters: 3005,
    });
    expect(
      dashboardB.earnings.sales.map((s) => ({
        targetType: s.targetType,
        commissionRateBps: s.commissionRateBps,
        commissionPiasters: s.commissionPiasters,
        earningPiasters: s.earningPiasters,
      })),
    ).toEqual(
      expect.arrayContaining([
        {
          targetType: 'PACKAGE',
          commissionRateBps: 1000,
          commissionPiasters: 401,
          earningPiasters: 3604,
        },
        {
          targetType: 'LECTURE',
          commissionRateBps: 10000,
          commissionPiasters: 3005,
          earningPiasters: 0,
        },
      ]),
    );

    // Final full ledger reconciliation
    const finalRows = await assertReconciled();
    const accounts = finalRows
      .filter((row) => row.scope === 'account')
      .map((row) => [row.kind, row.user_id, row.net_piasters]);
    expect(accounts).toHaveLength(7);
    expect(accounts).toEqual(
      expect.arrayContaining([
        ['PLATFORM_REVENUE', null, 7411n],
        ['RECHARGE_CODE_LIABILITY', null, -30_000n],
        ['STUDENT_WALLET', student.id, 12_975n],
        ['TEACHER_AVAILABLE', teacherA.teacher.id, 2238n],
        ['TEACHER_AVAILABLE', teacherB.teacher.id, 599n],
        ['TEACHER_PENDING', teacherA.teacher.id, 6777n],
        ['TEACHER_PENDING', teacherB.teacher.id, 0n],
      ]),
    );
  });

  it('rounds 1 basis point (0.01%) half-up without posting zero-value revenue entries', async () => {
    const adminCookie = await signInAdmin();
    const teacher = await approvedTeacher('bps-teacher', {
      prices: [3005, 5000],
    });
    const student = await fundedStudent(10_000);

    await http()
      .put(COMMISSION_PATH)
      .set('Cookie', adminCookie)
      .send({ commissionRateBps: 1 })
      .expect(200);

    // 3005 * 1 / 10000 = 0.3005 -> rounds to 0 commission, 3005 earning
    await http()
      .post('/student/lecture-purchases')
      .set('Cookie', student.cookie)
      .send({
        lectureId: teacher.first.id,
        pricePiasters: 3005,
        expectedUserId: student.id,
      })
      .expect(200);

    // 5000 * 1 / 10000 = 0.5 -> rounds half-up to 1 commission, 4999 earning
    await http()
      .post('/student/lecture-purchases')
      .set('Cookie', student.cookie)
      .send({
        lectureId: teacher.second.id,
        pricePiasters: 5000,
        expectedUserId: student.id,
      })
      .expect(200);

    const rows = await assertReconciled();
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'PLATFORM_REVENUE', net_piasters: 1n }),
        expect.objectContaining({
          kind: 'TEACHER_PENDING',
          user_id: teacher.teacher.id,
          net_piasters: 8004n,
        }),
      ]),
    );
  });
});
