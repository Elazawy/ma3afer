import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  asPiasters,
  contentCodeBatchSchema,
  studentWalletSchema,
  teacherDashboardResponseSchema,
} from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { EarningsSettlementService } from '../src/ledger/earnings-settlement.service';
import { LedgerService } from '../src/ledger/ledger.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { damagedPurchase } from './helpers/damaged-purchase';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

function withoutPayoutRequests(spendablePiasters: number) {
  return {
    minimumPayoutPiasters: null,
    requestedPiasters: 0,
    spendablePiasters,
    payoutRequests: [],
  };
}

describe('Lecture and Package Purchases (PostgreSQL)', () => {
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
      clock: new FakeClock(),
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

  async function fundedStudent(amount = 5000) {
    const student = await client.student('student');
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

  async function publishedLectures(name = 'teacher') {
    const teacherCookie = await client.signIn(name);
    const teacher = await prisma.user.update({
      where: { email: name + '@mo3afer.com' },
      data: {
        role: 'TEACHER',
        onboardingCompletedAt: new Date(),
        teacherProfile: { create: {} },
        teacherApplication: { create: { status: 'APPROVED' } },
      },
    });
    const subject = await prisma.subject.create({
      data: { slug: 'physics-' + name, nameAr: 'الفيزياء', sortOrder: 1 },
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
        title: 'الفيزياء',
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
      editPackage: (packageId: string, lectureIds: string[]) => {
        return request(app.getHttpServer())
          .put('/teacher/courses/' + course.id + '/packages/' + packageId)
          .set('Cookie', teacherCookie)
          .send({ name: 'باقة الحركة', pricePiasters: 4005, lectureIds });
      },
      course,
      first: section.lectures[0],
      second: section.lectures[1],
    };
  }

  function buy(
    { cookie, id }: { cookie: string; id: string },
    lectureId: string,
  ) {
    return request(app.getHttpServer())
      .post('/student/lecture-purchases')
      .set('Cookie', cookie)
      .send({ lectureId, pricePiasters: 3005, expectedUserId: id });
  }

  function reconcile() {
    return prisma.$queryRawUnsafe<
      {
        scope: string;
        kind: string;
        user_id: string;
        net_piasters: bigint;
        valid: boolean | null;
      }[]
    >(readFileSync(join(__dirname, '../prisma/reconcile-ledger.sql'), 'utf8'));
  }

  async function reconciledLedger(transactionCount: number) {
    const rows = await reconcile();
    expect(rows.filter((row) => row.valid === false)).toEqual([]);
    expect(rows.filter((row) => row.scope === 'transaction')).toHaveLength(
      transactionCount,
    );
    return rows;
  }

  async function createPackage(courseId: string, lectureIds: string[]) {
    const { id } = await prisma.package.create({
      data: {
        courseId,
        name: 'باقة الحركة',
        pricePiasters: 4005,
        lectures: { create: lectureIds.map((lectureId) => ({ lectureId })) },
      },
    });
    return {
      packageId: id,
      pricePiasters: 4005,
      lectureIds,
      overlapLectureIds: [] as string[],
    };
  }

  function buyPackage(
    student: { cookie: string; id: string },
    offer: Awaited<ReturnType<typeof createPackage>>,
  ) {
    return request(app.getHttpServer())
      .post('/student/package-purchases')
      .set('Cookie', student.cookie)
      .send({ ...offer, expectedUserId: student.id });
  }

  async function dashboardEarnings(
    cookie: string,
    query: Record<string, string> = {},
  ) {
    const response = await request(app.getHttpServer())
      .get('/teacher/dashboard')
      .set('Cookie', cookie)
      .query(query)
      .expect('Cache-Control', 'private, no-store')
      .expect(200);
    return teacherDashboardResponseSchema.parse(response.body).earnings;
  }

  function payTeacher(userId: string, amount: number) {
    return app.get(LedgerService).post('تحويل', [
      {
        kind: 'TEACHER_AVAILABLE',
        userId,
        amountPiasters: asPiasters(-amount),
      },
      { kind: 'PAYOUT_CLEARING', amountPiasters: asPiasters(amount) },
    ]);
  }

  it('shows zero Earnings and no Wallet sales on a new Teacher Dashboard', async () => {
    const { teacherCookie } = await publishedLectures();
    expect(await dashboardEarnings(teacherCookie)).toEqual({
      pendingPiasters: 0,
      availablePiasters: 0,
      withdrawnPiasters: 0,
      ...withoutPayoutRequests(0),
      batchDeductionsPiasters: 0,
      sales: [],
    });
  });

  it('keeps overlapping sales at their recorded terms and scopes the Teacher Dashboard to the session', async () => {
    const owner = await publishedLectures();
    const other = await publishedLectures('other');
    const student = await fundedStudent(10015);
    const offer = await createPackage(owner.course.id, [
      owner.first.id,
      owner.second.id,
    ]);
    await buy(student, owner.first.id).expect(200);
    await prisma.teacherProfile.update({
      where: { userId: owner.teacher.id },
      data: { commissionRateBps: 1250 },
    });
    await buyPackage(student, {
      ...offer,
      overlapLectureIds: [owner.first.id],
    }).expect(200);
    await buy(student, other.second.id).expect(200);

    await prisma.lecture.update({
      where: { id: owner.first.id },
      data: { pricePiasters: 9000, title: 'عنوان جديد' },
    });
    await prisma.package.update({
      where: { id: offer.packageId },
      data: { pricePiasters: 12000 },
    });
    await prisma.teacherProfile.update({
      where: { userId: owner.teacher.id },
      data: { commissionRateBps: 5000 },
    });

    const earnings = await dashboardEarnings(owner.teacherCookie, {
      teacherId: other.teacher.id,
    });
    expect(earnings).toMatchObject({
      pendingPiasters: 6208,
      sales: [
        {
          targetType: 'PACKAGE',
          targetId: offer.packageId,
          title: 'باقة الحركة',
          courseTitle: 'الفيزياء',
          pricePiasters: 4005,
          commissionRateBps: 1250,
          commissionPiasters: 501,
          earningPiasters: 3504,
        },
        {
          targetType: 'LECTURE',
          targetId: owner.first.id,
          title: 'السرعة',
          courseTitle: 'الفيزياء',
          pricePiasters: 3005,
          commissionRateBps: 1000,
          commissionPiasters: 301,
          earningPiasters: 2704,
        },
      ],
    });
    const forged = await dashboardEarnings(other.teacherCookie, {
      userId: owner.teacher.id,
      teacherId: owner.teacher.id,
      packageId: offer.packageId,
    });
    expect(forged).toMatchObject({
      pendingPiasters: 2704,
      sales: [{ targetId: other.second.id, title: 'العجلة' }],
    });
  });

  it('reconciles settlements, paid withdrawals and Content Code deductions on each Teacher Dashboard', async () => {
    const owner = await publishedLectures();
    const other = await publishedLectures('other');
    const student = await fundedStudent(10015);
    await buy(student, owner.first.id).expect(200);
    await buy(student, other.second.id).expect(200);
    await app
      .get(EarningsSettlementService)
      .run(new Date(Date.now() + 8 * 86_400_000));

    const batch = await request(app.getHttpServer())
      .post('/teacher/content-code-batches')
      .set('Cookie', owner.teacherCookie)
      .send({
        requestId: randomUUID(),
        targetType: 'LECTURE',
        targetId: owner.second.id,
        pricePiasters: 3005,
        quantity: 2,
        commissionRateBps: 1000,
        expiresOn: '2027-01-01',
      })
      .expect(201);
    const { codes } = contentCodeBatchSchema.parse(batch.body);
    await request(app.getHttpServer())
      .post('/student/content-codes/redeem')
      .set('Cookie', student.cookie)
      .send({ code: codes[0].code })
      .expect(201);
    const offer = await createPackage(owner.course.id, [owner.first.id]);
    await buyPackage(student, {
      ...offer,
      overlapLectureIds: [owner.first.id],
    }).expect(200);

    await payTeacher(owner.teacher.id, 1234);
    await payTeacher(other.teacher.id, 500);

    const earnings = await dashboardEarnings(owner.teacherCookie);
    expect(earnings).toMatchObject({
      pendingPiasters: 3604,
      availablePiasters: 869,
      withdrawnPiasters: 1234,
      ...withoutPayoutRequests(869),
      batchDeductionsPiasters: 601,
      sales: [{ targetId: offer.packageId }, { targetId: owner.first.id }],
    });
    const forged = await dashboardEarnings(other.teacherCookie, {
      teacherId: owner.teacher.id,
    });
    expect(forged).toMatchObject({
      pendingPiasters: 0,
      availablePiasters: 2204,
      withdrawnPiasters: 500,
      ...withoutPayoutRequests(2204),
      batchDeductionsPiasters: 0,
      sales: [{ targetId: other.second.id }],
    });
  });

  if (process.env.WALLET_BROWSER === '1') {
    it('reconciles a Teacher Dashboard in the browser after issuing a Content Code batch and reloading', async () => {
      const { chromium } = await import('playwright-core');
      const { teacher, teacherCookie, first, second, course } =
        await publishedLectures();
      const student = await fundedStudent(7010);
      await app.listen(3000, '127.0.0.1');
      const browser = await chromium.launch({ channel: 'chrome' });
      try {
        const page = await browser.newPage({
          viewport: { width: 375, height: 812 },
        });
        page.setDefaultTimeout(10000);
        await page.clock.setFixedTime(new Date('2026-12-22T10:00:00Z'));
        await page.context().addCookies([
          {
            name: 'ma3afer_access',
            value: teacherCookie.slice('ma3afer_access='.length),
            url: 'http://localhost:3001',
          },
        ]);
        await page.goto('http://localhost:3001/teacher');
        const panel = page.getByRole('region', { name: 'المبيعات والأرباح' });
        await panel.getByText('لا توجد مبيعات عبر المحفظة حتى الآن.').waitFor();
        expect(await panel.getAttribute('dir')).toBe('rtl');

        await buy(student, first.id).expect(200);
        await app
          .get(EarningsSettlementService)
          .run(new Date(Date.now() + 8 * 86_400_000));
        const offer = await createPackage(course.id, [first.id, second.id]);
        await buyPackage(student, {
          ...offer,
          overlapLectureIds: [first.id],
        }).expect(200);
        await payTeacher(teacher.id, 1234);
        await page.reload();
        await panel.getByText('14.70 ج.م').waitFor();
        expect(await panel.getByRole('listitem').count()).toBe(2);
        expect(
          await panel.evaluate((node) => node.scrollWidth <= node.clientWidth),
        ).toBe(true);
        const history = panel.getByText('مبيعات المحفظة', { exact: false });
        await history.focus();
        await page.keyboard.press('Enter');
        expect(await panel.getByText('السرعة').isVisible()).toBe(false);
        await page.keyboard.press('Enter');
        await panel.getByText('السرعة').waitFor();
        await page.getByRole('button', { name: 'إدارة الأكواد' }).click();
        await page
          .getByLabel('المحاضرة أو الباقة')
          .selectOption({ label: 'محاضرة · العجلة · الفيزياء · 30.05 ج.م' });
        await page.getByLabel('عدد الأكواد').fill('2');
        await page.getByLabel('آخر يوم لتفعيل الكود').fill('2027-01-01');
        await page.getByRole('button', { name: 'مراجعة العمولة' }).click();
        await page
          .getByRole('button', { name: 'تأكيد الإصدار والخصم' })
          .click();
        await page.getByText('تنزيل الأكواد النشطة').waitFor();
        await panel.getByText('8.69 ج.م').waitFor();
        await page.setViewportSize({ width: 1280, height: 900 });
        await page
          .getByRole('button', { name: 'التبديل إلى وضع المذاكرة الليلي' })
          .click();
        await page.reload();
        for (const amount of [
          '8.69',
          '6.01',
          '12.34',
          '30.05',
          '3.01',
          '27.04',
          '40.05',
          '4.01',
        ]) {
          await panel.getByText(amount + ' ج.م', { exact: true }).waitFor();
        }
        expect(
          await panel.getByText('36.04 ج.م', { exact: true }).count(),
        ).toBe(2);
      } finally {
        await browser.close();
      }
    }, 60000);
  }

  it('counts only the signed-in Teacher’s debit in a shared Payout Clearing transfer on the Teacher Dashboard', async () => {
    const owner = await publishedLectures();
    const other = await publishedLectures('other');
    const ledger = app.get(LedgerService);
    await ledger.post('أرباح', [
      { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-4007) },
      {
        kind: 'TEACHER_AVAILABLE',
        userId: owner.teacher.id,
        amountPiasters: asPiasters(2000),
      },
      {
        kind: 'TEACHER_AVAILABLE',
        userId: other.teacher.id,
        amountPiasters: asPiasters(2000),
      },
      {
        kind: 'TEACHER_PENDING',
        userId: owner.teacher.id,
        amountPiasters: asPiasters(7),
      },
    ]);
    await ledger.post('تحويل', [
      {
        kind: 'TEACHER_AVAILABLE',
        userId: owner.teacher.id,
        amountPiasters: asPiasters(-1234),
      },
      {
        kind: 'TEACHER_AVAILABLE',
        userId: other.teacher.id,
        amountPiasters: asPiasters(-456),
      },
      { kind: 'PAYOUT_CLEARING', amountPiasters: asPiasters(1690) },
    ]);
    expect(await dashboardEarnings(owner.teacherCookie)).toEqual({
      pendingPiasters: 7,
      availablePiasters: 766,
      withdrawnPiasters: 1234,
      ...withoutPayoutRequests(766),
      batchDeductionsPiasters: 0,
      sales: [],
    });
  });

  it('moves only the recorded Earning at exactly seven days and preserves the Wallet and Platform Revenue', async () => {
    const { teacher, first } = await publishedLectures();
    const student = await fundedStudent();
    const settlement = app.get(EarningsSettlementService);
    const receipt = await buy(student, first.id).expect(200);
    const sale = studentWalletSchema.parse(receipt.body).activity[0];
    const due = Date.parse(sale.postedAt) + 7 * 86_400_000;
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { commissionRateBps: 5000 },
    });
    const before = await reconcile();
    await settlement.run(new Date(due - 1));
    expect(await reconcile()).toEqual(before);
    await settlement.run(new Date(due));
    await client.wallet(student.cookie).expect(200, receipt.body);
    const rows = await reconciledLedger(3);
    expect(
      rows
        .filter((row) => row.scope === 'account')
        .map((row) => [row.kind, row.user_id, row.net_piasters]),
    ).toEqual([
      ['PLATFORM_REVENUE', null, 301n],
      ['RECHARGE_CODE_LIABILITY', null, -5000n],
      ['STUDENT_WALLET', student.id, 1995n],
      ['TEACHER_AVAILABLE', teacher.id, 2704n],
      ['TEACHER_PENDING', teacher.id, 0n],
    ]);
  });

  it('rejects a hold shorter than the three-day Refund window', async () => {
    await expect(
      prisma.platformSetting.update({
        where: { id: 'default' },
        data: { earningHoldDays: 2 },
      }),
    ).rejects.toThrow();
  });

  it('catches up overdue Lecture and Package Earnings for multiple Teachers once under a custom window', async () => {
    const lectureSeller = await publishedLectures();
    const packageSeller = await publishedLectures('other');
    const offer = await createPackage(packageSeller.course.id, [
      packageSeller.first.id,
    ]);
    const student = await fundedStudent(10015);
    const settlement = app.get(EarningsSettlementService);
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { earningHoldDays: 4 },
    });
    const receipt = await buy(student, lectureSeller.first.id).expect(200);
    const sale = studentWalletSchema.parse(receipt.body).activity[0];
    await buyPackage(student, offer).expect(200);
    await buy(student, lectureSeller.second.id).expect(200);
    await settlement.run(new Date(Date.parse(sale.postedAt) + 4 * 86_400_000));
    expect(await reconcile()).toContainEqual(
      expect.objectContaining({
        kind: 'TEACHER_PENDING',
        user_id: lectureSeller.teacher.id,
        net_piasters: 2704n,
      }),
    );

    const overdue = new Date(Date.parse(sale.postedAt) + 5 * 86_400_000);
    await settlement.run(overdue);
    const rows = await reconciledLedger(7);
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'TEACHER_AVAILABLE',
          user_id: lectureSeller.teacher.id,
          net_piasters: 5408n,
        }),
        expect.objectContaining({
          kind: 'TEACHER_AVAILABLE',
          user_id: packageSeller.teacher.id,
          net_piasters: 3604n,
        }),
      ]),
    );
    await settlement.run(overdue);
    expect(await reconcile()).toEqual(rows);
  });

  it('leaves revoked sales and Purchases without a matching pending Earning untouched', async () => {
    const { first, second, course, teacher } = await publishedLectures();
    const student = await fundedStudent(10015);
    await buy(student, first.id).expect(200);
    await damagedPurchase(
      prisma,
      app.get(LedgerService),
      student.id,
      teacher.id,
      second.id,
    );
    await prisma.entitlement.updateMany({
      where: { lectureId: first.id },
      data: { revokedAt: new Date() },
    });
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { commissionRateBps: 10000 },
    });
    const offer = await createPackage(course.id, [first.id]);
    await buyPackage(student, offer).expect(200);
    const before = await reconcile();
    await app
      .get(EarningsSettlementService)
      .run(new Date(Date.now() + 8 * 86_400_000));
    expect(await reconcile()).toEqual(before);
  });

  it('rolls back a failed transfer and settles it just once when workers retry concurrently', async () => {
    const { first, teacher } = await publishedLectures();
    const student = await fundedStudent();
    await buy(student, first.id).expect(200);
    const settlement = app.get(EarningsSettlementService);
    const overdue = new Date(Date.now() + 8 * 86_400_000);
    const before = await reconcile();
    await prisma.$executeRaw`ALTER TABLE purchases ADD CONSTRAINT fail_settlement CHECK (settlement_transaction_id IS NULL) NOT VALID`;
    try {
      await expect(settlement.run(overdue)).rejects.toThrow();
      expect(await reconcile()).toEqual(before);
    } finally {
      await prisma.$executeRaw`ALTER TABLE purchases DROP CONSTRAINT fail_settlement`;
    }
    await Promise.all([settlement.run(overdue), settlement.run(overdue)]);
    const rows = await reconciledLedger(3);
    expect(rows).toContainEqual(
      expect.objectContaining({
        kind: 'TEACHER_AVAILABLE',
        user_id: teacher.id,
        net_piasters: 2704n,
      }),
    );
  });

  it('continues settling other Teachers when an earlier transfer fails', async () => {
    const student = await fundedStudent(6010);
    const sales: { purchaseId: string; teacherId: string }[] = [];
    for (const name of ['teacher', 'other']) {
      const { first, teacher } = await publishedLectures(name);
      const receipt = await buy(student, first.id).expect(200);
      const sale = studentWalletSchema.parse(receipt.body).activity[0];
      sales.push({ purchaseId: sale.purchase!.id, teacherId: teacher.id });
    }
    const [blocked, eligible] = sales.sort((a, b) =>
      a.purchaseId.localeCompare(b.purchaseId),
    );
    // The ledger rejects new Teacher accounts after a role change.
    await prisma.user.update({
      where: { id: blocked.teacherId },
      data: { role: 'ADMIN' },
    });
    const settlement = app.get(EarningsSettlementService);
    const overdue = new Date(Date.now() + 8 * 86_400_000);
    await expect(settlement.run(overdue)).rejects.toThrow();
    expect(await reconciledLedger(4)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'TEACHER_PENDING',
          user_id: blocked.teacherId,
          net_piasters: 2704n,
        }),
        expect.objectContaining({
          kind: 'TEACHER_AVAILABLE',
          user_id: eligible.teacherId,
          net_piasters: 2704n,
        }),
      ]),
    );
  });

  it('flags a balanced settlement that does not match the Purchase Earning during reconciliation', async () => {
    const { first, teacher } = await publishedLectures();
    const student = await fundedStudent();
    await buy(student, first.id).expect(200);
    const wrong = await app.get(LedgerService).post('تسوية غير صحيحة', [
      {
        kind: 'TEACHER_PENDING',
        userId: teacher.id,
        amountPiasters: asPiasters(-1),
      },
      {
        kind: 'TEACHER_AVAILABLE',
        userId: teacher.id,
        amountPiasters: asPiasters(1),
      },
    ]);
    await prisma.purchase.updateMany({
      data: { settlementTransactionId: wrong.id },
    });
    expect(await reconcile()).toContainEqual(
      expect.objectContaining({
        transaction_id: wrong.id,
        net_piasters: 0n,
        valid: false,
      }),
    );
  });

  it('charges the full Package price once despite direct overlap and reconciles the receipt and pending Earning', async () => {
    const { course, first, second, teacher } = await publishedLectures();
    const offer = await createPackage(course.id, [first.id, second.id]);
    const student = await fundedStudent(7010);
    await buy(student, first.id).expect(200);
    await prisma.teacherProfile.update({
      where: { userId: teacher.id },
      data: { commissionRateBps: 1250 },
    });
    offer.overlapLectureIds = [first.id];
    const [a, b] = await Promise.all([
      buyPackage(student, offer),
      buyPackage(student, offer),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body).toEqual(b.body);
    const wallet = studentWalletSchema.parse(a.body);
    expect(wallet.balancePiasters).toBe(0);
    expect(wallet.activity).toHaveLength(3);
    expect(wallet.activity[0]).toMatchObject({
      amountPiasters: -4005,
      descriptionAr: 'باقة الحركة',
      purchase: { status: 'COMPLETED', packageId: offer.packageId },
    });
    await client.wallet(student.cookie).expect(200, a.body);
    await buyPackage(student, offer).expect(200, a.body);
    const rows = await reconcile();
    expect(rows.filter((row) => row.valid === false)).toEqual([]);
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ commission_rate_bps: 1250, valid: true }),
        expect.objectContaining({
          kind: 'PLATFORM_REVENUE',
          net_piasters: 802n,
        }),
        expect.objectContaining({
          kind: 'TEACHER_PENDING',
          user_id: teacher.id,
          net_piasters: 6208n,
        }),
      ]),
    );
  });

  it('checks the exact visible Package membership, price and publication at confirmation without spending on stale offers', async () => {
    const { course, first, second } = await publishedLectures();
    const offer = await createPackage(course.id, [first.id, second.id]);
    const student = await fundedStudent();
    const before = await client.wallet(student.cookie);
    await buyPackage(student, { ...offer, pricePiasters: 4000 }).expect(409);
    await buyPackage(student, {
      ...offer,
      lectureIds: [first.id, first.id],
    }).expect(409);
    await prisma.lecture.update({
      where: { id: second.id },
      data: { isPublished: false },
    });
    await buyPackage(student, offer).expect(409);
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { minPricePiasters: 5000 },
    });
    const visible = { ...offer, lectureIds: [first.id] };
    await buyPackage(student, visible).expect(409);
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { minPricePiasters: 1000 },
    });
    await prisma.course.update({
      where: { id: course.id },
      data: { status: 'UNPUBLISHED' },
    });
    await buyPackage(student, visible).expect(409);
    await client.wallet(student.cookie).expect(200, before.body);
    await prisma.course.update({
      where: { id: course.id },
      data: { status: 'PUBLISHED' },
    });
    await buyPackage(student, visible).expect(200);
  });

  it('resolves direct and live Package access without double-selling a Lecture or silently changing the overlap', async () => {
    const { course, first, second } = await publishedLectures();
    const single = await createPackage(course.id, [first.id]);
    const both = await createPackage(course.id, [first.id, second.id]);
    const student = await fundedStudent(12000);
    const paid = await buyPackage(student, single).expect(200);
    expect(paid.body).toMatchObject({
      access: { lectureIds: [first.id], packageIds: [single.packageId] },
    });
    await buy(student, first.id).expect(200, paid.body);
    await buy(student, second.id).expect(200);
    await buyPackage(student, both).expect(409);
    const review = await client.wallet(student.cookie);
    const reviewed = studentWalletSchema.parse(review.body);
    expect(reviewed.balancePiasters).toBe(4990);
    expect(reviewed.access?.lectureIds).toEqual([first.id, second.id].sort());
    const confirmed = await buyPackage(student, {
      ...both,
      overlapLectureIds: [first.id, second.id],
    }).expect(200);
    expect(confirmed.body).toMatchObject({ balancePiasters: 985 });
    const other = await client.student('other');
    await client
      .wallet(other.cookie)
      .expect(200, { balancePiasters: 0, activity: [] });
  });

  it('allows pre-sale removals, extends an existing Package Entitlement immediately and blocks later removals', async () => {
    const { course, first, second, editPackage } = await publishedLectures();
    const offer = await createPackage(course.id, [first.id, second.id]);
    const student = await fundedStudent();
    await editPackage(offer.packageId, [first.id]).expect(200);
    await buyPackage(student, offer).expect(409);
    const paid = await buyPackage(student, {
      ...offer,
      lectureIds: [first.id],
    }).expect(200);
    expect(paid.body).toMatchObject({ access: { lectureIds: [first.id] } });
    await editPackage(offer.packageId, offer.lectureIds).expect(200);
    await editPackage(offer.packageId, [second.id])
      .expect(409)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'PACKAGE_REMOVAL_BLOCKED' }),
      );
    const current = await client.wallet(student.cookie);
    const wallet = studentWalletSchema.parse(current.body);
    expect(wallet).toMatchObject({
      balancePiasters: 995,
      access: {
        lectureIds: [first.id, second.id].sort(),
        packageIds: [offer.packageId],
      },
    });
    expect(wallet.activity).toHaveLength(2);
    await buy(student, second.id).expect(200, current.body);
  });

  it('serializes a competing removal and the first Package sale so only one succeeds', async () => {
    const { course, first, second, editPackage } = await publishedLectures();
    const offer = await createPackage(course.id, [first.id, second.id]);
    const student = await fundedStudent();
    const [sale, edit] = await Promise.all([
      buyPackage(student, offer),
      editPackage(offer.packageId, [second.id]),
    ]);
    expect([sale.status, edit.status].sort()).toEqual([200, 409]);
    const wallet = await client.wallet(student.cookie).expect(200);
    if (sale.status === 200) {
      expect(edit.body).toMatchObject({ code: 'PACKAGE_REMOVAL_BLOCKED' });
      expect(wallet.body).toMatchObject({
        balancePiasters: 995,
        access: { lectureIds: [first.id, second.id].sort() },
      });
    } else {
      expect(sale.body).toMatchObject({ code: 'PACKAGE_CHANGED' });
      expect(wallet.body).toMatchObject({ balancePiasters: 5000 });
      await buyPackage(student, { ...offer, lectureIds: [second.id] }).expect(
        200,
      );
    }
  });

  it('excludes expired and revoked Entitlements from overlap while preserving the removal guard for grants without a Purchase', async () => {
    const { course, first, second, editPackage } = await publishedLectures();
    const previous = await createPackage(course.id, [first.id, second.id]);
    const offer = await createPackage(course.id, [first.id, second.id]);
    const student = await fundedStudent();
    await prisma.entitlement.createMany({
      data: [
        {
          studentId: student.id,
          lectureId: first.id,
          expiresAt: new Date('2025-01-01'),
        },
        {
          studentId: student.id,
          packageId: previous.packageId,
          expiresAt: new Date('2027-06-30T21:00:00Z'),
          revokedAt: new Date(),
        },
      ],
    });
    await editPackage(previous.packageId, [first.id]).expect(409);
    await buyPackage(student, previous)
      .expect(409)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'ENTITLEMENT_INACTIVE' }),
      );
    await buy(student, first.id).expect(409);
    const review = await client.wallet(student.cookie).expect(200);
    expect(review.body).not.toHaveProperty('access');
    expect(review.body).toMatchObject({ balancePiasters: 5000 });
    await buyPackage(student, offer).expect(200);
  });

  it('rechecks a Verified Phone and serializes Package and Lecture spending from one Wallet', async () => {
    const { course, first, second } = await publishedLectures();
    const student = await fundedStudent(5000);
    const offer = await createPackage(course.id, [first.id]);
    const profile = await prisma.studentProfile.update({
      where: { userId: student.id },
      data: { phoneVerified: false, verifiedPhone: null },
    });
    await buyPackage(student, offer)
      .expect(403)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'VERIFIED_PHONE_REQUIRED' }),
      );
    await prisma.studentProfile.update({
      where: { userId: student.id },
      data: { phoneVerified: true, verifiedPhone: profile.phone },
    });
    const attempts = await Promise.all([
      buyPackage(student, offer),
      buy(student, second.id),
    ]);
    expect(attempts.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(attempts.find((r) => r.status === 409)?.body).toMatchObject({
      code: 'INSUFFICIENT_BALANCE',
    });
    const wallet = await client.wallet(student.cookie).expect(200);
    expect(studentWalletSchema.parse(wallet.body).activity).toHaveLength(2);
  });

  it('grants direct access, reloads the private receipt and reconciles the Wallet, revenue and pending Earning', async () => {
    const { teacher, first } = await publishedLectures();
    const student = await fundedStudent();
    const receipt = await buy(student, first.id)
      .expect('Cache-Control', 'no-store')
      .expect(200);
    const wallet = studentWalletSchema.parse(receipt.body);
    expect(wallet.balancePiasters).toBe(1995);
    expect(wallet.activity[0]).toMatchObject({
      amountPiasters: -3005,
      descriptionAr: 'السرعة',
      purchase: { status: 'COMPLETED', lectureId: first.id },
    });
    await client.wallet(student.cookie).expect(200, receipt.body);
    const other = await client.student('other');
    await client
      .wallet(other.cookie)
      .query({ userId: student.id })
      .expect(200, { balancePiasters: 0, activity: [] });
    const rows = await reconcile();
    expect(rows.filter((row) => row.valid === false)).toEqual([]);
    expect(
      rows
        .filter((row) => row.scope === 'account')
        .map((row) => [row.kind, row.user_id, row.net_piasters]),
    ).toEqual([
      ['PLATFORM_REVENUE', null, 301n],
      ['RECHARGE_CODE_LIABILITY', null, -5000n],
      ['STUDENT_WALLET', student.id, 1995n],
      ['TEACHER_PENDING', teacher.id, 2704n],
    ]);
  });

  it('rechecks the published Course, paid Lecture and displayed price without spending on a stale confirmation', async () => {
    const { first, course } = await publishedLectures();
    const student = await fundedStudent();
    const before = studentWalletSchema.parse(
      (await client.wallet(student.cookie)).body,
    );
    const where = { id: first.id };
    await prisma.lecture.update({ where, data: { pricePiasters: 3500 } });
    await buy(student, first.id)
      .expect(409)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'PRICE_CHANGED' }),
      );
    await prisma.lecture.update({
      where,
      data: { isFree: true, pricePiasters: null },
    });
    await buy(student, first.id).expect(409);
    await prisma.lecture.update({
      where,
      data: { isFree: false, pricePiasters: 3005, isPublished: false },
    });
    await buy(student, first.id).expect(409);
    await prisma.lecture.update({ where, data: { isPublished: true } });
    await prisma.course.update({
      where: { id: course.id },
      data: { status: 'UNPUBLISHED' },
    });
    await buy(student, first.id).expect(409);
    await client.wallet(student.cookie).expect(200, before);
  });

  it('serializes competing spending and never overdraws the Wallet', async () => {
    const { first, second } = await publishedLectures();
    const student = await fundedStudent(3005);
    const attempts = await Promise.all([
      buy(student, first.id),
      buy(student, second.id),
    ]);
    expect(attempts.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(attempts.find((r) => r.status === 409)?.body).toMatchObject({
      code: 'INSUFFICIENT_BALANCE',
    });
    const wallet = await client.wallet(student.cookie).expect(200);
    expect(wallet.body).toMatchObject({ balancePiasters: 0 });
    expect(studentWalletSchema.parse(wallet.body).activity).toHaveLength(2);
  });

  it('returns the original receipt for simultaneous confirmations and later retries, even after spending the entire balance', async () => {
    const { first } = await publishedLectures();
    const student = await fundedStudent(3005);
    const [a, b] = await Promise.all([
      buy(student, first.id),
      buy(student, first.id),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(b.body).toEqual(a.body);
    await buy(student, first.id).expect(200, a.body);
    expect(a.body).toMatchObject({ balancePiasters: 0 });
    expect(studentWalletSchema.parse(a.body).activity).toHaveLength(2);
  });

  it('keeps the global rate at sale and applies a Teacher override only to subsequent Purchases', async () => {
    const { teacher, first, second } = await publishedLectures();
    const student = await fundedStudent(6010);
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { commissionRateBps: 1250 },
    });
    await buy(student, first.id).expect(200);
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { commissionRateBps: 500 },
    });
    await prisma.teacherProfile.update({
      where: { userId: teacher.id },
      data: { commissionRateBps: 3333 },
    });
    await buy(student, second.id).expect(200);
    await prisma.teacherProfile.update({
      where: { userId: teacher.id },
      data: { commissionRateBps: null },
    });
    const rows = await reconcile();
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          scope: 'transaction',
          commission_rate_bps: 1250,
          valid: true,
        }),
        expect.objectContaining({
          scope: 'transaction',
          commission_rate_bps: 3333,
          valid: true,
        }),
        expect.objectContaining({
          kind: 'PLATFORM_REVENUE',
          net_piasters: 1378n,
        }),
        expect.objectContaining({
          kind: 'TEACHER_PENDING',
          user_id: teacher.id,
          net_piasters: 4632n,
        }),
      ]),
    );
  });

  it('honors zero and full commission without posting a zero-value Ledger Entry', async () => {
    const { teacher, first, second } = await publishedLectures();
    const student = await fundedStudent(6010);
    await prisma.teacherProfile.update({
      where: { userId: teacher.id },
      data: { commissionRateBps: 0 },
    });
    await buy(student, first.id).expect(200);
    await prisma.teacherProfile.update({
      where: { userId: teacher.id },
      data: { commissionRateBps: 10000 },
    });
    await buy(student, second.id).expect(200);
    expect(await reconcile()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ commission_rate_bps: 0, valid: true }),
        expect.objectContaining({ commission_rate_bps: 10000, valid: true }),
        expect.objectContaining({
          kind: 'TEACHER_PENDING',
          net_piasters: 3005n,
        }),
        expect.objectContaining({
          kind: 'PLATFORM_REVENUE',
          net_piasters: 3005n,
        }),
      ]),
    );
  });

  it('rolls back the posting and Entitlement when the Purchase write fails, allowing a clean retry', async () => {
    const { first } = await publishedLectures();
    const student = await fundedStudent();
    const before = studentWalletSchema.parse(
      (await client.wallet(student.cookie)).body,
    );
    const report = await reconcile();
    await prisma.$executeRaw`ALTER TABLE purchases ADD CONSTRAINT fail_purchase CHECK (false) NOT VALID`;
    try {
      await buy(student, first.id).expect(500);
      await client.wallet(student.cookie).expect(200, before);
      expect(await reconcile()).toEqual(report);
    } finally {
      await prisma.$executeRaw`ALTER TABLE purchases DROP CONSTRAINT fail_purchase`;
    }
    const retry = await buy(student, first.id).expect(200);
    expect(retry.body).toMatchObject({ balancePiasters: 1995 });
  });

  it('requires a current Verified Phone even on a funded Wallet and rejects an untrusted origin or forged owner', async () => {
    const { first } = await publishedLectures();
    const student = await fundedStudent();
    const before = studentWalletSchema.parse(
      (await client.wallet(student.cookie)).body,
    );
    await buy(student, first.id)
      .set('Origin', 'https://untrusted.example')
      .expect(403);
    await request(app.getHttpServer())
      .post('/student/lecture-purchases')
      .set('Cookie', student.cookie)
      .send({
        lectureId: first.id,
        pricePiasters: 3005,
        studentId: student.id,
        expectedUserId: student.id,
      })
      .expect(400);
    await prisma.studentProfile.update({
      where: { userId: student.id },
      data: { phoneVerified: false, verifiedPhone: null },
    });
    await buy(student, first.id)
      .expect(403)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'VERIFIED_PHONE_REQUIRED' }),
      );
    await client.wallet(student.cookie).expect(200, before);
  });

  it('does not sell below a minimum raised since publication', async () => {
    const { first } = await publishedLectures();
    const student = await fundedStudent();
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { minPricePiasters: 4000 },
    });
    await buy(student, first.id).expect(409);
    const wallet = await client.wallet(student.cookie).expect(200);
    expect(wallet.body).toMatchObject({ balancePiasters: 5000 });
  });

  it('rejects a confirmation reviewed under another account without debiting the current Student', async () => {
    const { first } = await publishedLectures();
    const student = await fundedStudent();
    const other = await client.student('other');
    await buy({ cookie: student.cookie, id: other.id }, first.id)
      .expect(409)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'ACCOUNT_CHANGED' }),
      );
    const wallet = await client.wallet(student.cookie);
    expect(wallet.body).toMatchObject({ balancePiasters: 5000 });
  });
});
