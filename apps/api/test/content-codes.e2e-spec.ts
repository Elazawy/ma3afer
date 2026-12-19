import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  asPiasters,
  contentCodeBatchSchema,
  contentCodeWorkspaceSchema,
} from '@ma3afer/shared';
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

describe('Teacher Content Codes (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const start = new Date('2026-12-19T21:59:59Z');
  const clock = new FakeClock(start);
  const http = () => request(app.getHttpServer());
  const list = (cookie: string) => http().get(path).set('Cookie', cookie);

  beforeAll(async () => {
    app = await createTestApp({ googleOAuthClient: google, clock });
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

  it('preserves a redeemed code when the Teacher attempts to revoke it', async () => {
    const { id, cookie, lecture } = await seller();
    await fund(id);
    const batch = contentCodeBatchSchema.parse(
      (await issue(cookie, lectureInput(lecture.id)).expect(201)).body,
    );
    const code = batch.codes[0].code;
    await prisma.contentCode.update({
      where: { code },
      data: { redeemedAt: clock.now() },
    });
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
