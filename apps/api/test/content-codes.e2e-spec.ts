import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  asPiasters,
  contentCodeBatchSchema,
  contentCodeWorkspaceSchema,
  rechargeCodeBatchSchema,
  studentWalletSchema,
} from '@ma3afer/shared';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { EarningsSettlementService } from '../src/ledger/earnings-settlement.service';
import { LedgerService } from '../src/ledger/ledger.service';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

const path = '/teacher/content-code-batches';

describe('Content Codes (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const whatsapp = {
    sendCode: jest
      .fn<Promise<void>, [string, string]>()
      .mockResolvedValue(undefined),
  };
  const start = new Date('2026-12-19T21:59:59Z');
  const clock = new FakeClock(start);
  const http = () => request(app.getHttpServer());
  const list = (cookie: string) => http().get(path).set('Cookie', cookie);

  beforeAll(async () => {
    app = await createTestApp({ googleOAuthClient: google, clock, whatsapp });
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    clock.advanceMs(start.getTime() - clock.now().getTime());
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await app.close();
  });

  async function seller(name = 'teacher') {
    const cookie = await client.signIn(name);
    const { id } = await prisma.user.update({
      where: { email: name + '@mo3afer.com' },
      data: {
        role: 'TEACHER',
        onboardingCompletedAt: new Date(),
        teacherProfile: { create: {} },
        teacherApplication: { create: { status: 'APPROVED' } },
      },
    });
    const { gradeId, trackId } = await prisma.gradeTrack.findFirstOrThrow();
    const course = await prisma.course.create({
      data: {
        teacher: { connect: { id } },
        academicYear: '2026/2027',
        title: 'الفيزياء',
        status: 'PUBLISHED',
        subjectOffering: {
          create: {
            gradeId,
            trackId,
            sortOrder: 1,
            subjectId: (
              await prisma.subject.create({
                data: { slug: name, nameAr: 'الفيزياء', sortOrder: 1 },
              })
            ).id,
          },
        },
        sections: {
          create: {
            title: 'الحركة',
            sortOrder: 1,
            lectures: {
              create: [
                { title: 'السرعة', sortOrder: 1, pricePiasters: 3005 },
                { title: 'مقدمة', sortOrder: 2, isFree: true },
              ],
            },
          },
        },
      },
      include: {
        sections: { include: { lectures: { orderBy: { sortOrder: 'asc' } } } },
      },
    });
    const [lecture, free] = course.sections[0].lectures;
    const coursePackage = await prisma.package.create({
      data: {
        courseId: course.id,
        name: 'باقة الحركة',
        pricePiasters: 4005,
        lectures: { create: { lectureId: lecture.id } },
      },
    });
    return { id, cookie, lecture, free, coursePackage };
  }

  it('offers only the signed-in Teacher’s paid content with the effective rate', async () => {
    const { cookie, lecture, coursePackage } = await seller();
    await seller('other');
    await http().get(path).expect(401);
    await list(await client.signIn('student')).expect(403);
    await list(cookie).expect(200, {
      commissionRateBps: 1000,
      availablePiasters: 0,
      batches: [],
      targets: [
        {
          targetType: 'LECTURE',
          targetId: lecture.id,
          title: 'السرعة',
          courseTitle: 'الفيزياء',
          pricePiasters: 3005,
        },
        {
          targetType: 'PACKAGE',
          targetId: coursePackage.id,
          title: 'باقة الحركة',
          courseTitle: 'الفيزياء',
          pricePiasters: 4005,
        },
      ],
    });
  });

  const issue = (cookie: string, body: object) =>
    http().post(path).set('Cookie', cookie).send(body);
  const lectureInput = (targetId: string) => ({
    requestId: randomUUID(),
    targetType: 'LECTURE',
    targetId,
    quantity: 3,
    expiresOn: '2026-12-19',
    pricePiasters: 3005,
    commissionRateBps: 1000,
  });

  async function fund(
    userId: string,
    amount = 2000,
    kind: 'TEACHER_AVAILABLE' | 'TEACHER_PENDING' = 'TEACHER_AVAILABLE',
  ) {
    await app.get(LedgerService).post('أرباح', [
      { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-amount) },
      { kind, userId, amountPiasters: asPiasters(amount) },
    ]);
  }

  function reconcile() {
    return prisma.$queryRawUnsafe<
      {
        scope: string;
        kind: string;
        net_piasters: bigint;
        valid: boolean | null;
        commission_rate_bps: number | null;
      }[]
    >(readFileSync(join(__dirname, '../prisma/reconcile-ledger.sql'), 'utf8'));
  }

  it('charges one rounded batch commission for distinct Lecture codes and leaves Student access and funds alone', async () => {
    const { id, cookie, lecture } = await seller();
    const student = await client.student('student');
    await fund(id);
    const input = lectureInput(lecture.id);
    const response = await issue(cookie, input).expect(201);
    expect(response.body).toMatchObject({
      title: 'السرعة',
      quantity: 3,
      commissionRateBps: 1000,
      commissionPiasters: 902,
      targetType: 'LECTURE',
      targetId: lecture.id,
    });
    const { codes } = response.body as {
      codes: { code: string; status: string }[];
    };
    expect(codes).toHaveLength(3);
    expect(new Set(codes.map((row) => row.code)).size).toBe(3);
    expect(codes.every((row) => row.status === 'ACTIVE')).toBe(true);
    await client
      .wallet(student.cookie)
      .expect(200, { balancePiasters: 0, activity: [] });
    const rows = await reconcile();
    expect(rows.filter((row) => row.valid === false)).toEqual([]);
    expect(
      rows
        .filter((row) => row.scope === 'transaction')
        .map((row) => row.commission_rate_bps),
    ).toContain(1000);
    expect(
      rows
        .filter((row) => row.scope === 'account')
        .map((row) => [row.kind, row.net_piasters]),
    ).toEqual([
      ['PAYMOB_CLEARING', -2000n],
      ['PLATFORM_REVENUE', 902n],
      ['TEACHER_AVAILABLE', 1098n],
    ]);
  });

  it('rejects stale Package confirmations and preserves the original override, title and charge in history', async () => {
    const { id, cookie, coursePackage } = await seller();
    await fund(id);
    const input = {
      ...lectureInput(coursePackage.id),
      targetType: 'PACKAGE',
      pricePiasters: 4005,
      quantity: 2,
    };
    await prisma.teacherProfile.update({
      where: { userId: id },
      data: { commissionRateBps: 1250 },
    });
    expect((await list(cookie)).body).toMatchObject({
      commissionRateBps: 1250,
    });
    await issue(cookie, input).expect(409);
    const reviewed = { ...input, commissionRateBps: 1250 };
    await issue(cookie, { ...reviewed, pricePiasters: 1 }).expect(409);
    const batch = contentCodeBatchSchema.parse(
      (await issue(cookie, reviewed).expect(201)).body,
    );
    await prisma.teacherProfile.update({
      where: { userId: id },
      data: { commissionRateBps: null },
    });
    await prisma.platformSetting.update({
      where: { id: 'default' },
      data: { commissionRateBps: 500 },
    });
    await prisma.package.update({
      where: { id: coursePackage.id },
      data: { name: 'باقة جديدة', pricePiasters: 5000 },
    });
    await http()
      .get(path + '/' + batch.id)
      .set('Cookie', cookie)
      .expect(200, batch);
    expect((await list(cookie)).body).toMatchObject({
      commissionRateBps: 500,
      availablePiasters: 999,
      batches: [
        {
          id: batch.id,
          title: 'باقة الحركة',
          targetType: 'PACKAGE',
          targetId: coursePackage.id,
          pricePiasters: 4005,
          commissionRateBps: 1250,
          commissionPiasters: 1001,
        },
      ],
    });
  });

  it('excludes pending Earnings and serializes competing spends of the last available funds', async () => {
    const { id, cookie, lecture } = await seller();
    await fund(id, 10000, 'TEACHER_PENDING');
    const buy = () => issue(cookie, lectureInput(lecture.id));
    await buy().expect(409);
    await fund(id, 902);
    const results = await Promise.all([buy(), buy(), buy()]);
    expect(results.map((row) => row.status).sort()).toEqual([201, 409, 409]);
    const workspace = contentCodeWorkspaceSchema.parse(
      (await list(cookie)).body,
    );
    expect(workspace.batches).toHaveLength(1);
    expect(workspace.availablePiasters).toBe(0);
    expect(
      (await reconcile())
        .filter((row) => row.scope === 'account')
        .map((row) => [row.kind, row.net_piasters]),
    ).toEqual([
      ['PAYMOB_CLEARING', -10902n],
      ['PLATFORM_REVENUE', 902n],
      ['TEACHER_AVAILABLE', 0n],
      ['TEACHER_PENDING', 10000n],
    ]);
  });

  it('returns the same batch for simultaneous retries and rejects reuse for different terms', async () => {
    const { id, cookie, lecture } = await seller();
    await fund(id);
    const input = lectureInput(lecture.id.toUpperCase());
    const [first, retry] = await Promise.all([
      issue(cookie, input),
      issue(cookie, input),
    ]);
    expect([first.status, retry.status]).toEqual([201, 201]);
    expect(retry.body).toEqual(first.body);
    await issue(cookie, { ...input, quantity: 1 }).expect(409);
    expect((await list(cookie)).body).toMatchObject({
      availablePiasters: 1098,
      batches: [{ quantity: 3 }],
    });
  });

  const revoke = (cookie: string, id: string, code: string) =>
    http()
      .post(path + '/' + id + '/revoke')
      .set('Cookie', cookie)
      .send({ code });

  it('isolates issue, history, retrieval and revocation by Teacher and never refunds a revoked code', async () => {
    const owner = await seller();
    const other = await seller('other');
    await fund(owner.id);
    await fund(other.id);
    const input = lectureInput(owner.lecture.id);
    await issue(other.cookie, input).expect(409);
    await issue(other.cookie, {
      ...input,
      targetType: 'PACKAGE',
      targetId: owner.coursePackage.id,
      pricePiasters: 4005,
    }).expect(409);
    await issue(owner.cookie, lectureInput(owner.free.id)).expect(409);
    await issue(owner.cookie, input)
      .set('Origin', 'https://untrusted.example')
      .expect(403);
    const batch = contentCodeBatchSchema.parse(
      (await issue(owner.cookie, input).expect(201)).body,
    );
    const code = batch.codes[1].code;
    const before = await reconcile();
    expect((await list(other.cookie)).body).toMatchObject({ batches: [] });
    await http()
      .get(path + '/' + batch.id)
      .set('Cookie', other.cookie)
      .expect(404);
    await revoke(other.cookie, batch.id, code).expect(404);
    await http()
      .get(path + '/' + batch.id)
      .set('Cookie', owner.cookie)
      .expect(200, batch);
    const changed = await revoke(owner.cookie, batch.id, code).expect(200);
    expect(changed.body).toMatchObject({
      codes: [
        { status: 'ACTIVE' },
        { code, status: 'REVOKED' },
        { status: 'ACTIVE' },
      ],
    });
    await issue(owner.cookie, input).expect(201, changed.body);
    await http()
      .get(path + '/' + batch.id)
      .set('Cookie', owner.cookie)
      .expect(200, changed.body);
    expect(await reconcile()).toEqual(before);
  });

  it('expires unused codes at Cairo midnight and refuses expired issuance and revocation', async () => {
    const { id, cookie, lecture } = await seller();
    await fund(id);
    const input = lectureInput(lecture.id);
    const batch = contentCodeBatchSchema.parse(
      (await issue(cookie, input).expect(201)).body,
    );
    await revoke(cookie, batch.id, batch.codes[0].code).expect(200);
    clock.advanceMs(1000);
    await issue(cookie, lectureInput(lecture.id)).expect(400);
    await revoke(cookie, batch.id, batch.codes[1].code).expect(404);
    const result = await http()
      .get(path + '/' + batch.id)
      .set('Cookie', cookie)
      .expect(200);
    expect(result.body).toMatchObject({
      codes: [
        { status: 'REVOKED' },
        { status: 'EXPIRED' },
        { status: 'EXPIRED' },
      ],
    });
  });

  it('honours a zero override without an empty Ledger Transaction', async () => {
    const { id, cookie, lecture } = await seller();
    await prisma.teacherProfile.update({
      where: { userId: id },
      data: { commissionRateBps: 0 },
    });
    const batch = await issue(cookie, {
      ...lectureInput(lecture.id),
      commissionRateBps: 0,
    }).expect(201);
    expect(batch.body).toMatchObject({
      commissionPiasters: 0,
      commissionRateBps: 0,
    });
    expect(
      (await reconcile()).filter((row) => row.scope === 'transaction'),
    ).toEqual([]);
  });

  it('rolls back the posting and batch when a code write fails, allowing a clean retry', async () => {
    const { id, cookie, lecture } = await seller();
    await fund(id);
    const input = lectureInput(lecture.id);
    const before = await reconcile();
    await prisma.$executeRaw`ALTER TABLE content_codes ADD CONSTRAINT fail_issue CHECK (false) NOT VALID`;
    try {
      await issue(cookie, input).expect(500);
      expect(await reconcile()).toEqual(before);
      expect((await list(cookie)).body).toMatchObject({
        batches: [],
        availablePiasters: 2000,
      });
    } finally {
      await prisma.$executeRaw`ALTER TABLE content_codes DROP CONSTRAINT fail_issue`;
    }
    await issue(cookie, input).expect(201);
    expect((await list(cookie)).body).toMatchObject({
      availablePiasters: 1098,
    });
  });

  const redeemPath = '/student/content-codes/redeem';
  const redeem = (cookie: string, code: string) =>
    http().post(redeemPath).set('Cookie', cookie).send({ code });

  async function verifiedStudent(name = 'student', phone?: string) {
    const student = await client.student(name, phone);
    await client.requestCode(student.cookie).expect(200);
    await client
      .confirm(student.cookie, whatsapp.sendCode.mock.calls.at(-1)![1])
      .expect(200);
    return student;
  }

  async function issueLectureBatch(
    teacher: Awaited<ReturnType<typeof seller>>,
  ) {
    const response = await issue(
      teacher.cookie,
      lectureInput(teacher.lecture.id),
    ).expect(201);
    return contentCodeBatchSchema.parse(response.body);
  }

  async function lectureBatch() {
    const teacher = await seller();
    await fund(teacher.id);
    const batch = await issueLectureBatch(teacher);
    return { teacher, batch, code: batch.codes[0].code };
  }

  it('unlocks the Lecture without a Wallet charge and shows the Teacher an irrevocably redeemed code', async () => {
    const { teacher, batch, code } = await lectureBatch();
    const { cookie, lecture, coursePackage } = teacher;
    const student = await verifiedStudent();
    const before = await reconcile();
    await redeem(student.cookie, '  ' + code.toLowerCase() + ' ').expect(201, {
      targetType: 'LECTURE',
      targetId: lecture.id,
      title: 'السرعة',
      courseId: coursePackage.courseId,
    });
    await client.wallet(student.cookie).expect(200, {
      balancePiasters: 0,
      activity: [],
      access: { lectureIds: [lecture.id], packageIds: [] },
    });
    expect(await reconcile()).toEqual(before);
    await revoke(cookie, batch.id, code).expect(404);
    const result = await http()
      .get(path + '/' + batch.id)
      .set('Cookie', cookie)
      .expect(200);
    expect(contentCodeBatchSchema.parse(result.body).codes[0]).toEqual({
      code,
      status: 'REDEEMED',
    });
  });

  it('protects Package membership only after redemption and includes later additions without a Purchase', async () => {
    const { id, cookie, lecture, coursePackage } = await seller();
    const student = await verifiedStudent();
    const second = await prisma.lecture.create({
      data: {
        sectionId: lecture.sectionId,
        title: 'العجلة',
        sortOrder: 3,
        pricePiasters: 2000,
      },
    });
    const edit = (lectureIds: string[]) =>
      http()
        .put(
          '/teacher/courses/' +
            coursePackage.courseId +
            '/packages/' +
            coursePackage.id,
        )
        .set('Cookie', cookie)
        .send({ name: 'باقة المراجعة', pricePiasters: 4005, lectureIds });
    await fund(id);
    const batch = contentCodeBatchSchema.parse(
      (
        await issue(cookie, {
          ...lectureInput(coursePackage.id),
          targetType: 'PACKAGE',
          pricePiasters: 4005,
        }).expect(201)
      ).body,
    );
    await edit([second.id]).expect(200);
    const before = await reconcile();
    await redeem(student.cookie, batch.codes[0].code).expect(201, {
      targetType: 'PACKAGE',
      targetId: coursePackage.id,
      title: 'باقة المراجعة',
      courseId: coursePackage.courseId,
    });
    const checkAccess = (lectureIds: string[]) =>
      client.wallet(student.cookie).expect(200, {
        balancePiasters: 0,
        activity: [],
        access: { lectureIds, packageIds: [coursePackage.id] },
      });
    await checkAccess([second.id]);
    await edit([lecture.id])
      .expect(409)
      .expect(({ body }) => {
        expect(body).toMatchObject({ code: 'PACKAGE_REMOVAL_BLOCKED' });
      });
    await edit([lecture.id, second.id]).expect(200);
    await checkAccess([lecture.id, second.id].sort());
    expect(await reconcile()).toEqual(before);
  });

  it('keeps the code active when a different Student signs in before submission', async () => {
    const { teacher, batch, code } = await lectureBatch();
    const original = await verifiedStudent();
    const current = await verifiedStudent('other', '01112345678');
    await http()
      .post(redeemPath)
      .set('Cookie', current.cookie)
      .send({ code, expectedUserId: original.id })
      .expect(409)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'ACCOUNT_CHANGED' }),
      );
    await http()
      .get(path + '/' + batch.id)
      .set('Cookie', teacher.cookie)
      .expect(200, batch);
    await client
      .wallet(current.cookie)
      .expect(200, { balancePiasters: 0, activity: [] });
    await http()
      .post(redeemPath)
      .set('Cookie', original.cookie)
      .send({ code, expectedUserId: original.id })
      .expect(201);
  });

  it('keeps a second code usable by another Student when the Lecture is already unlocked', async () => {
    const { batch, code } = await lectureBatch();
    const student = await verifiedStudent();
    const other = await verifiedStudent('other', '01112345678');
    await redeem(student.cookie, code).expect(201);
    const spare = batch.codes[1].code;
    await redeem(student.cookie, spare).expect(409);
    await redeem(other.cookie, spare).expect(201);
  });

  it('leaves the code active on direct requests before, during and after failed phone verification', async () => {
    const { teacher, batch, code } = await lectureBatch();
    const { cookie } = await client.student('student');
    await http().post(redeemPath).send({ code }).expect(401);
    await redeem(teacher.cookie, code).expect(403);
    const blocked = () =>
      redeem(cookie, code)
        .expect(403)
        .expect(({ body }) => {
          expect(body).toMatchObject({ code: 'VERIFIED_PHONE_REQUIRED' });
        });
    await blocked();
    await client.requestCode(cookie).expect(200);
    await blocked();
    const otp = whatsapp.sendCode.mock.calls.at(-1)![1];
    await client
      .confirm(cookie, otp === '000000' ? '111111' : '000000')
      .expect(400);
    await blocked();
    await client
      .wallet(cookie)
      .expect(200, { balancePiasters: 0, activity: [] });
    await http()
      .get(path + '/' + batch.id)
      .set('Cookie', teacher.cookie)
      .expect(200, batch);
  });

  it('grants access to just one competing Student and rejects every replay', async () => {
    const { code, teacher } = await lectureBatch();
    const students = [
      await verifiedStudent(),
      await verifiedStudent('other', '01112345678'),
    ];
    const attempts = await Promise.all(
      students.map(({ cookie }) => redeem(cookie, code)),
    );
    expect(attempts.map(({ status }) => status).sort()).toEqual([201, 409]);
    for (const [index, { cookie }] of students.entries()) {
      await redeem(cookie, code)
        .expect(409)
        .expect(({ body }) => {
          expect(body).toMatchObject({ code: 'CONTENT_CODE_REDEEMED' });
        });
      await client.wallet(cookie).expect(200, {
        balancePiasters: 0,
        activity: [],
        ...(attempts[index].status === 201 && {
          access: { lectureIds: [teacher.lecture.id], packageIds: [] },
        }),
      });
    }
  });

  it('refuses unknown, revoked and expired codes without granting access', async () => {
    const { teacher, batch, code } = await lectureBatch();
    const { cookie } = await verifiedStudent();
    await redeem(cookie, code)
      .set('Origin', 'https://untrusted.example')
      .expect(403);
    await http()
      .post(redeemPath)
      .set('Cookie', cookie)
      .send({ code, lectureId: randomUUID() })
      .expect(400);
    await redeem(cookie, 'CC-INVALID').expect(400);
    await revoke(teacher.cookie, batch.id, code).expect(200);
    await redeem(cookie, code)
      .expect(409)
      .expect(({ body }) => {
        expect(body).toMatchObject({ code: 'CONTENT_CODE_REVOKED' });
      });
    clock.advanceMs(1000);
    await redeem(cookie, batch.codes[1].code)
      .expect(409)
      .expect(({ body }) => {
        expect(body).toMatchObject({ code: 'CONTENT_CODE_EXPIRED' });
      });
    await client
      .wallet(cookie)
      .expect(200, { balancePiasters: 0, activity: [] });
  });

  it('rolls back a claim when the Entitlement write fails and allows a retry', async () => {
    const { teacher, batch, code } = await lectureBatch();
    const { cookie } = await verifiedStudent();
    await prisma.$executeRaw`ALTER TABLE entitlements ADD CONSTRAINT fail_grant CHECK (false) NOT VALID`;
    try {
      await redeem(cookie, code).expect(500);
      await client
        .wallet(cookie)
        .expect(200, { balancePiasters: 0, activity: [] });
      await http()
        .get(path + '/' + batch.id)
        .set('Cookie', teacher.cookie)
        .expect(200, batch);
    } finally {
      await prisma.$executeRaw`ALTER TABLE entitlements DROP CONSTRAINT fail_grant`;
    }
    await redeem(cookie, code).expect(201);
  });

  it('balances a verified Top-Up, Purchase, settlement and batch charge with no posting on redemption', async () => {
    const teacher = await seller();
    const purchasingStudent = await verifiedStudent();
    const admin = await client.signIn('admin');
    await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
    const topUp = await http()
      .post('/admin/recharge-code-batches')
      .set('Cookie', admin)
      .send({ valuePiasters: 5000, quantity: 1, expiresOn: '2027-01-31' })
      .expect(201);
    const [recharge] = rechargeCodeBatchSchema.parse(topUp.body).codes;
    await http()
      .post('/student/recharge-codes/redeem')
      .set('Cookie', purchasingStudent.cookie)
      .send({ code: recharge.code })
      .expect(201);
    const purchase = await http()
      .post('/student/lecture-purchases')
      .set('Cookie', purchasingStudent.cookie)
      .send({
        lectureId: teacher.lecture.id,
        pricePiasters: 3005,
        expectedUserId: purchasingStudent.id,
      })
      .expect(200);
    const wallet = studentWalletSchema.parse(purchase.body);
    expect(wallet.balancePiasters).toBe(1995);
    const sale = wallet.activity.find((entry) => entry.purchase)!;
    await app
      .get(EarningsSettlementService)
      .run(new Date(Date.parse(sale.postedAt) + 7 * 86_400_000));
    const batch = await issueLectureBatch(teacher);
    expect(batch.commissionPiasters).toBe(902);
    const before = await reconcile();
    const recipient = await verifiedStudent('recipient', '01112345678');
    await redeem(recipient.cookie, batch.codes[0].code).expect(201);
    await client.wallet(purchasingStudent.cookie).expect(200, purchase.body);
    await client.wallet(recipient.cookie).expect(200, {
      balancePiasters: 0,
      activity: [],
      access: { lectureIds: [teacher.lecture.id], packageIds: [] },
    });
    const rows = await reconcile();
    expect(rows).toEqual(before);
    expect(rows.filter((row) => row.scope === 'transaction')).toHaveLength(4);
    expect(rows.filter((row) => row.valid === false)).toEqual([]);
    expect(rows.find((row) => row.scope === 'total')).toMatchObject({
      net_piasters: 0n,
      valid: true,
    });
    expect(
      rows
        .filter((row) => row.scope === 'account')
        .map((row) => [row.kind, row.net_piasters]),
    ).toEqual([
      ['PLATFORM_REVENUE', 1203n],
      ['RECHARGE_CODE_LIABILITY', -5000n],
      ['STUDENT_WALLET', 1995n],
      ['TEACHER_AVAILABLE', 1802n],
      ['TEACHER_PENDING', 0n],
    ]);
  });

  it.each(['expired', 'revoked'])(
    'grants fresh access after an %s Entitlement without reusing the previous code',
    async (reason) => {
      const { teacher, batch, code } = await lectureBatch();
      const student = await verifiedStudent();
      await redeem(student.cookie, code).expect(201);
      await prisma.entitlement.updateMany({
        where: { studentId: student.id, lectureId: teacher.lecture.id },
        data:
          reason === 'expired'
            ? { expiresAt: clock.now() }
            : { revokedAt: clock.now() },
      });
      await client
        .wallet(student.cookie)
        .expect(200, { balancePiasters: 0, activity: [] });
      await redeem(student.cookie, batch.codes[1].code).expect(201);
      await redeem(student.cookie, code).expect(409);
      const access = {
        balancePiasters: 0,
        activity: [],
        access: { lectureIds: [teacher.lecture.id], packageIds: [] },
      };
      await client.wallet(student.cookie).expect(200, access);
      await http()
        .post('/student/lecture-purchases')
        .set('Cookie', student.cookie)
        .send({
          lectureId: teacher.lecture.id,
          pricePiasters: 3005,
          expectedUserId: student.id,
        })
        .expect(200, access);
    },
  );

  it('flags a missing code even when a zero commission required no posting', async () => {
    const { id, cookie, lecture } = await seller();
    await prisma.teacherProfile.update({
      where: { userId: id },
      data: { commissionRateBps: 0 },
    });
    const batch = contentCodeBatchSchema.parse(
      (
        await issue(cookie, {
          ...lectureInput(lecture.id),
          commissionRateBps: 0,
        }).expect(201)
      ).body,
    );
    await prisma.contentCode.delete({ where: { code: batch.codes[0].code } });
    expect(await reconcile()).toContainEqual(
      expect.objectContaining({ scope: 'batch', valid: false }),
    );
  });

  it('enforces single use, revocation and the Cairo expiry boundary in PostgreSQL', async () => {
    const { id, cookie, lecture } = await seller();
    await fund(id);
    const batch = contentCodeBatchSchema.parse(
      (await issue(cookie, lectureInput(lecture.id)).expect(201)).body,
    );
    const [used, cancelled, expired] = batch.codes;
    await revoke(cookie, batch.id, cancelled.code).expect(200);
    const claim = (code: string) =>
      prisma.contentCode.update({
        where: { code },
        data: { redeemedAt: clock.now() },
      });
    await claim(used.code);
    await expect(claim(used.code)).rejects.toThrow();
    await expect(claim(cancelled.code)).rejects.toThrow();
    clock.advanceMs(1000);
    await expect(claim(expired.code)).rejects.toThrow();
  });
});
