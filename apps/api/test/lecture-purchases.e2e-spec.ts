import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asPiasters, studentWalletSchema } from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { LedgerService } from '../src/ledger/ledger.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

describe('Lecture Purchases (PostgreSQL)', () => {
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
    app = await createTestApp({ googleOAuthClient: google, whatsapp });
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

  async function publishedLectures() {
    const teacher = await prisma.user.create({
      data: { role: 'TEACHER', teacherProfile: { create: {} } },
    });
    const subject = await prisma.subject.create({
      data: { slug: 'physics', nameAr: 'الفيزياء', sortOrder: 1 },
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
