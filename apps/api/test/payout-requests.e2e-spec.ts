import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  asPiasters,
  currentUserSchema,
  type PayoutRequest,
  payoutRequestSchema,
  teacherDashboardResponseSchema,
} from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { LedgerService } from '../src/ledger/ledger.service';
import { NotificationEmails } from '../src/notifications/notification-emails';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeEmailClient } from './helpers/fake-email-client';
import { publishedCourse } from './helpers/published-course';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

const settings = '/admin/payouts/minimum';
const now = new Date('2026-12-22T12:00:00Z');

describe('Payout Requests (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const email = new FakeEmailClient();
  const clock = new FakeClock(now);
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp({
      googleOAuthClient: google,
      clock,
      email,
    });
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    clock.advanceMs(now.getTime() - clock.now().getTime());
    email.reset();
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await app.close();
  });

  async function admin(name = 'admin') {
    const cookie = await client.signIn(name);
    await promoteUserToAdmin(prisma, name + '@mo3afer.com');
    return cookie;
  }

  const setMinimum = (cookie: string, minimumPayoutPiasters: number) =>
    http().put(settings).set('Cookie', cookie).send({ minimumPayoutPiasters });

  it('lets only Admins set a positive integer minimum and shows it to Teachers', async () => {
    const cookie = await admin();
    const teacher = await publishedCourse(prisma, client);
    await http()
      .get(settings)
      .set('Cookie', cookie)
      .expect(200, { minimumPayoutPiasters: null });
    await setMinimum(teacher.cookie, 500).expect(403);
    for (const invalid of [0, -1, 10.5, 2_147_483_648]) {
      await setMinimum(cookie, invalid).expect(400);
    }
    await setMinimum(cookie, 500).expect(200, { minimumPayoutPiasters: 500 });
    const result = await http()
      .get('/teacher/dashboard')
      .set('Cookie', teacher.cookie)
      .expect(200);
    expect(result.body).toMatchObject({
      earnings: { minimumPayoutPiasters: 500 },
    });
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
  const submit = (cookie: string, input: object) =>
    http().post('/teacher/payout-requests').set('Cookie', cookie).send(input);
  const terms = (teacherId: string) => ({
    teacherId,
    requestId: randomUUID(),
    amountPiasters: 500,
    method: 'INSTAPAY',
    minimumPayoutPiasters: 500,
    spendablePiasters: 2000,
  });
  async function earnings(cookie: string) {
    const response = await http()
      .get('/teacher/dashboard')
      .set('Cookie', cookie)
      .expect(200);
    return teacherDashboardResponseSchema.parse(response.body).earnings;
  }

  it('reserves the exact minimum, preserves every Ledger Account and replays a lost response only for the same terms', async () => {
    const { cookie, id } = await publishedCourse(prisma, client);
    await fund(id);
    await setMinimum(await admin(), 500).expect(200);
    const accounts = () =>
      prisma.ledgerAccount.findMany({
        include: { entries: true },
        orderBy: { id: 'asc' },
      });
    const before = await accounts();
    const input = terms(id);
    const first = await submit(cookie, input).expect(201);
    const receipt = payoutRequestSchema.parse(first.body);
    expect(first.body).toEqual({
      id: receipt.id,
      method: 'INSTAPAY',
      amountPiasters: 500,
      submittedAt: now.toISOString(),
      status: 'REQUESTED',
    });
    await submit(cookie, input).expect(201, receipt);
    await submit(cookie, { ...input, method: 'BANK_TRANSFER' }).expect(409);
    expect(await earnings(cookie)).toMatchObject({
      availablePiasters: 2000,
      requestedPiasters: 500,
      spendablePiasters: 1500,
      withdrawnPiasters: 0,
      payoutRequests: [receipt],
    });
    expect(await accounts()).toEqual(before);
  });

  const queue = '/admin/payouts/requests';
  async function pendingRequest() {
    const teacher = await publishedCourse(prisma, client);
    const administrator = await admin();
    await setMinimum(administrator, 500).expect(200);
    await fund(teacher.id);
    const input = { ...terms(teacher.id), amountPiasters: 1500 };
    const result = await submit(teacher.cookie, input).expect(201);
    return {
      teacher,
      administrator,
      input,
      receipt: payoutRequestSchema.parse(result.body),
    };
  }

  it('shows only Admins the Teacher and submitted terms awaiting review', async () => {
    const { administrator, teacher, receipt } = await pendingRequest();
    await http().get(queue).expect(401);
    await http().get(queue).set('Cookie', teacher.cookie).expect(403);
    await http()
      .get(queue)
      .set('Cookie', administrator)
      .expect(200, [
        { ...receipt, teacherId: teacher.id, teacherName: 'يوسف خالد' },
      ]);
  });

  const decisionPath = (id: string) => `${queue}/${id}/decision`;
  const approvedQueue = queue + '/approved';
  const decide = (cookie: string, id: string, status: string) =>
    http().put(decisionPath(id)).set('Cookie', cookie).send({ status });
  const inbox = (cookie: string) =>
    http().get('/notifications').set('Cookie', cookie);

  it('lists only approved transfers with their original terms for Admins', async () => {
    const { administrator, teacher, receipt } = await pendingRequest();
    const approved = () =>
      http().get(approvedQueue).set('Cookie', administrator);
    await approved().expect(200, []);
    await decide(administrator, receipt.id, 'APPROVED').expect(200);
    await http().get(approvedQueue).expect(401);
    await http().get(approvedQueue).set('Cookie', teacher.cookie).expect(403);
    await approved().expect(200, [
      {
        ...receipt,
        status: 'APPROVED',
        teacherId: teacher.id,
        teacherName: 'يوسف خالد',
      },
    ]);
  });

  const paymentPath = (id: string) => `${queue}/${id}/payment`;
  const pay = (cookie: string, id: string, reference = 'IP-1234') =>
    http().put(paymentPath(id)).set('Cookie', cookie).send({ reference });

  async function approvedRequest() {
    const request = await pendingRequest();
    await decide(request.administrator, request.receipt.id, 'APPROVED').expect(
      200,
    );
    return request;
  }

  async function expectReconciledPayment(teacherId: string) {
    const rows = await prisma.$queryRawUnsafe<
      { scope: string; valid: boolean | null; net_piasters: bigint }[]
    >(readFileSync(join(__dirname, '../prisma/reconcile-ledger.sql'), 'utf8'));
    expect(rows.filter((row) => row.valid === false)).toEqual([]);
    expect(rows.filter((row) => row.scope === 'transaction')).toHaveLength(2);
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          scope: 'total',
          valid: true,
          net_piasters: 0n,
        }),
        expect.objectContaining({
          kind: 'TEACHER_AVAILABLE',
          user_id: teacherId,
          net_piasters: 500n,
        }),
        expect.objectContaining({
          kind: 'PAYOUT_CLEARING',
          net_piasters: 1500n,
        }),
      ]),
    );
  }

  it('posts the approved manual transfer, replacing the reservation with a reconciled withdrawal', async () => {
    const { teacher, receipt, input } = await approvedRequest();
    const payer = await admin('payer');
    const me = await http().get('/auth/me').set('Cookie', payer).expect(200);
    clock.advanceMs(1000);
    const paid = { ...receipt, status: 'PAID' };
    await pay(payer, receipt.id).expect(200, {
      ...paid,
      paidById: currentUserSchema.parse(me.body).id,
      paidAt: clock.now().toISOString(),
    });
    await http().get(approvedQueue).set('Cookie', payer).expect(200, []);
    await submit(teacher.cookie, input).expect(201, paid);
    expect(await earnings(teacher.cookie)).toMatchObject({
      availablePiasters: 500,
      requestedPiasters: 0,
      spendablePiasters: 500,
      withdrawnPiasters: 1500,
      batchDeductionsPiasters: 0,
      payoutRequests: [paid],
    });
    await expectReconciledPayment(teacher.id);
    await fund(teacher.id, 500);
    await issue(teacher.cookie, teacher.lecture.id).expect(201);
    expect(await earnings(teacher.cookie)).toMatchObject({
      availablePiasters: 98,
      withdrawnPiasters: 1500,
      batchDeductionsPiasters: 902,
    });
  });

  it('replays the original approval receipt after payment without reopening the request', async () => {
    const { administrator, receipt, teacher } = await pendingRequest();
    const approve = () => decide(administrator, receipt.id, 'APPROVED');
    const approval = await approve().expect(200);
    clock.advanceMs(1000);
    const payer = await admin('payer');
    await pay(payer, receipt.id).expect(200);
    await approve().expect(200, approval.body);
    await decide(payer, receipt.id, 'APPROVED').expect(409);
    await http()
      .get(approvedQueue)
      .set('Cookie', administrator)
      .expect(200, []);
    expect((await earnings(teacher.cookie)).payoutRequests).toEqual([
      { ...receipt, status: 'PAID' },
    ]);
    expect((await inbox(teacher.cookie)).body).toHaveLength(2);
  });

  it('records one concurrent confirmation and replays only the same Admin and reference', async () => {
    const { administrator, teacher, receipt } = await approvedRequest();
    const second = await admin('second');
    const [first, other] = await Promise.all([
      pay(administrator, receipt.id, ' IP-1234 '),
      pay(second, receipt.id, 'IP-5678'),
    ]);
    expect([first.status, other.status].sort()).toEqual([200, 409]);
    const [payer, reference, result, loser] =
      first.status === 200
        ? ([administrator, 'IP-1234', first, second] as const)
        : ([second, 'IP-5678', other, administrator] as const);
    clock.advanceMs(5000);
    await pay(payer, receipt.id, reference).expect(200, result.body);
    await pay(loser, receipt.id, reference).expect(409);
    await pay(payer, receipt.id, 'changed').expect(409);
    await decide(administrator, receipt.id, 'REJECTED').expect(409);
    await expectReconciledPayment(teacher.id);
  });

  it('rejects missing or invalid references, unauthorized callers and unapproved payments', async () => {
    const { administrator, teacher, receipt } = await pendingRequest();
    const { id } = receipt;
    await pay(administrator, id).expect(409);
    await pay(administrator, randomUUID()).expect(404);
    await expectStillPending(teacher.cookie, receipt);
    await decide(administrator, id, 'REJECTED').expect(200);
    await pay(administrator, id).expect(409);

    const next = await submit(teacher.cookie, terms(teacher.id)).expect(201);
    const approvedId = payoutRequestSchema.parse(next.body).id;
    await decide(administrator, approvedId, 'APPROVED').expect(200);
    const path = paymentPath(approvedId);
    await http().put(path).send({ reference: '123' }).expect(401);
    await pay(teacher.cookie, approvedId).expect(403);
    await pay((await client.student('student')).cookie, approvedId).expect(403);
    await pay(administrator, approvedId)
      .set('Origin', 'https://untrusted.invalid')
      .expect(403);
    for (const body of [
      {},
      { reference: '  ' },
      { reference: 123 },
      { reference: '\u0000' },
      { reference: '\u200b\u200f\u061c' },
      { reference: 'abc', amountPiasters: 1, method: 'BANK_TRANSFER' },
    ]) {
      await http()
        .put(path)
        .set('Cookie', administrator)
        .send(body)
        .expect(400);
    }
    expect(await earnings(teacher.cookie)).toMatchObject({
      availablePiasters: 2000,
      requestedPiasters: 500,
      withdrawnPiasters: 0,
    });
    expect((await inbox(teacher.cookie)).body).toHaveLength(2);
  });

  const decisionMessages = {
    APPROVED:
      'تمت الموافقة على طلب سحب أرباحك. المبلغ محجوز لحين التحويل اليدوي.',
    REJECTED: 'تم رفض طلب سحب أرباحك. يمكنك استخدام المبلغ مرة أخرى.',
  };
  async function expectDecisionNotice(
    cookie: string,
    id: string,
    status: keyof typeof decisionMessages,
  ) {
    const messageAr = decisionMessages[status];
    const href = '/teacher#payout-' + id;
    const linkLabelAr = 'عرض طلب السحب';
    const response = await inbox(cookie).expect(200);
    expect(response.body).toMatchObject([{ messageAr, linkLabelAr, href }]);
    await expectPayoutEmail(
      (response.body as { id: string }[])[0].id,
      messageAr,
      href,
    );
  }

  async function expectPayoutEmail(
    idempotencyKey: string,
    messageAr: string,
    href: string,
  ) {
    const worker = app.get(NotificationEmails);
    await worker.run(new Date());
    await worker.run(new Date(Date.now() + 120_000));
    expect(email.send.mock.calls).toEqual([
      [
        {
          to: 'teacher@mo3afer.com',
          idempotencyKey,
          text: `${messageAr}\n\nعرض طلب السحب\nhttp://localhost:3001${href}`,
        },
      ],
    ]);
  }

  it('rolls back payment if the inbox fails and delivers one private notice per channel on retry', async () => {
    const { administrator, teacher, receipt } = await approvedRequest();
    const other = await publishedCourse(prisma, client, 'other');
    await expectDecisionNotice(teacher.cookie, receipt.id, 'APPROVED');
    email.reset();
    const confirm = () => pay(administrator, receipt.id);
    await prisma.$executeRaw`ALTER TABLE notifications ADD CONSTRAINT fail_notice CHECK (false) NOT VALID`;
    try {
      await confirm().expect(500);
    } finally {
      await prisma.$executeRaw`ALTER TABLE notifications DROP CONSTRAINT fail_notice`;
    }
    expect(await earnings(teacher.cookie)).toMatchObject({
      availablePiasters: 2000,
      requestedPiasters: 1500,
      withdrawnPiasters: 0,
      payoutRequests: [{ ...receipt, status: 'APPROVED' }],
    });
    const worker = app.get(NotificationEmails);
    await worker.run(new Date());
    expect(email.send).not.toHaveBeenCalled();

    const [first, retry] = await Promise.all([
      confirm().expect(200),
      confirm().expect(200),
    ]);
    expect(retry.body).toEqual(first.body);
    await expectReconciledPayment(teacher.id);
    await inbox(other.cookie).expect(200, []);
    await inbox(administrator).expect(200, []);
    const messageAr = 'تم تحويل أرباحك. يمكنك مراجعة طلب السحب في سجل الطلبات.';
    const href = '/teacher#payout-' + receipt.id;
    const linkLabelAr = 'عرض طلب السحب';
    const response = await inbox(teacher.cookie).expect(200);
    expect(response.body).toMatchObject([
      { messageAr, linkLabelAr, href },
      { messageAr: decisionMessages.APPROVED },
    ]);
    await expectPayoutEmail(
      (response.body as { id: string }[])[0].id,
      messageAr,
      href,
    );
  });

  it('approves once, preserves the reservation for manual transfer and notifies only its Teacher', async () => {
    const { administrator, teacher, receipt } = await pendingRequest();
    const me = await http()
      .get('/auth/me')
      .set('Cookie', administrator)
      .expect(200);
    clock.advanceMs(1000);
    const decision = {
      id: receipt.id,
      status: 'APPROVED',
      reviewedById: currentUserSchema.parse(me.body).id,
      reviewedAt: clock.now().toISOString(),
    };
    await decide(administrator, receipt.id, 'APPROVED').expect(200, decision);
    clock.advanceMs(1000);
    await decide(administrator, receipt.id, 'APPROVED').expect(200, decision);
    await decide(administrator, receipt.id, 'REJECTED').expect(409);
    await http().get(queue).set('Cookie', administrator).expect(200, []);
    expect(await earnings(teacher.cookie)).toMatchObject({
      availablePiasters: 2000,
      requestedPiasters: 1500,
      spendablePiasters: 500,
      withdrawnPiasters: 0,
      payoutRequests: [{ ...receipt, status: 'APPROVED' }],
    });
    await issue(teacher.cookie, teacher.lecture.id).expect(409);
    const other = await publishedCourse(prisma, client, 'other');
    expect((await earnings(other.cookie)).payoutRequests).toEqual([]);
    await inbox(other.cookie).expect(200, []);
    await inbox(administrator).expect(200, []);
    await expectDecisionNotice(teacher.cookie, receipt.id, 'APPROVED');
  });

  it('releases a rejected reservation once for a Content Code batch without posting a payout', async () => {
    const { administrator, teacher, receipt, input } = await pendingRequest();
    const reject = () => decide(administrator, receipt.id, 'REJECTED');
    const result = await reject().expect(200);
    await reject().expect(200, result.body);
    await decide(administrator, receipt.id, 'APPROVED').expect(409);
    await submit(teacher.cookie, input).expect(201, {
      ...receipt,
      status: 'REJECTED',
    });
    expect(await earnings(teacher.cookie)).toMatchObject({
      availablePiasters: 2000,
      requestedPiasters: 0,
      spendablePiasters: 2000,
      withdrawnPiasters: 0,
      payoutRequests: [{ ...receipt, status: 'REJECTED' }],
    });
    await issue(teacher.cookie, teacher.lecture.id).expect(201);
    await reject().expect(200, result.body);
    expect(await earnings(teacher.cookie)).toMatchObject({
      spendablePiasters: 1098,
      batchDeductionsPiasters: 902,
    });
    await expectDecisionNotice(teacher.cookie, receipt.id, 'REJECTED');
  });

  it('commits one of two conflicting Admin decisions and delivers only its outcome', async () => {
    const { administrator, teacher, receipt } = await pendingRequest();
    const second = await admin('second');
    const [approval, rejection] = await Promise.all([
      decide(administrator, receipt.id, 'APPROVED'),
      decide(second, receipt.id, 'REJECTED'),
    ]);
    expect([approval.status, rejection.status].sort()).toEqual([200, 409]);
    const approved = approval.status === 200;
    const status = approved ? 'APPROVED' : 'REJECTED';
    await decide(approved ? second : administrator, receipt.id, status).expect(
      409,
    );
    expect(await earnings(teacher.cookie)).toMatchObject({
      requestedPiasters: approved ? 1500 : 0,
      spendablePiasters: approved ? 500 : 2000,
      withdrawnPiasters: 0,
      payoutRequests: [{ ...receipt, status }],
    });
    await expectDecisionNotice(teacher.cookie, receipt.id, status);
  });

  async function expectStillPending(cookie: string, receipt: PayoutRequest) {
    expect(await earnings(cookie)).toMatchObject({
      requestedPiasters: 1500,
      spendablePiasters: 500,
      payoutRequests: [receipt],
    });
    await inbox(cookie).expect(200, []);
    await app.get(NotificationEmails).run(new Date());
    expect(email.send).not.toHaveBeenCalled();
  }

  it('rolls back the release if the inbox write fails and allows a clean retry', async () => {
    const { administrator, teacher, receipt } = await pendingRequest();
    await prisma.$executeRaw`ALTER TABLE notifications ADD CONSTRAINT fail_notice CHECK (false) NOT VALID`;
    try {
      await decide(administrator, receipt.id, 'REJECTED').expect(500);
    } finally {
      await prisma.$executeRaw`ALTER TABLE notifications DROP CONSTRAINT fail_notice`;
    }
    await expectStillPending(teacher.cookie, receipt);
    await decide(administrator, receipt.id, 'REJECTED').expect(200);
    await expectDecisionNotice(teacher.cookie, receipt.id, 'REJECTED');
  });

  it('rejects unauthorized, cross-origin and invalid decisions without notifying or releasing funds', async () => {
    const { administrator, teacher, receipt } = await pendingRequest();
    await http()
      .put(decisionPath(receipt.id))
      .send({ status: 'APPROVED' })
      .expect(401);
    await decide(teacher.cookie, receipt.id, 'APPROVED').expect(403);
    await decide(
      (await client.student('student')).cookie,
      receipt.id,
      'REJECTED',
    ).expect(403);
    await decide(administrator, receipt.id, 'REJECTED')
      .set('Origin', 'https://untrusted.invalid')
      .expect(403);
    await decide(administrator, receipt.id, 'REQUESTED').expect(400);
    await decide(administrator, randomUUID(), 'APPROVED').expect(404);
    await expectStillPending(teacher.cookie, receipt);
  });

  it('reuses the same email delivery key after an ambiguous provider response', async () => {
    const { administrator, teacher, receipt } = await pendingRequest();
    await decide(administrator, receipt.id, 'REJECTED').expect(200);
    const worker = app.get(NotificationEmails);
    email.send.mockRejectedValueOnce(new Error('Lost response'));
    await expect(worker.run(new Date())).rejects.toThrow(
      'Notification email delivery failed',
    );
    await worker.run(new Date(Date.now() + 120_000));
    await worker.run(new Date(Date.now() + 240_000));
    const response = await inbox(teacher.cookie).expect(200);
    expect(response.body).toHaveLength(1);
    expect(email.send).toHaveBeenCalledTimes(2);
    expect(email.send.mock.calls[0]).toEqual(email.send.mock.calls[1]);
    expect(email.send.mock.calls[0][0].idempotencyKey).toBe(
      (response.body as { id: string }[])[0].id,
    );
  });

  const codes = '/teacher/content-code-batches';
  const issue = (cookie: string, targetId: string) =>
    http().post(codes).set('Cookie', cookie).send({
      requestId: randomUUID(),
      targetId,
      targetType: 'LECTURE',
      quantity: 3,
      pricePiasters: 3005,
      commissionRateBps: 1000,
      expiresOn: '2027-01-01',
    });

  it('excludes open requests from the quoted and chargeable Earnings for Content Codes', async () => {
    const { cookie, id, lecture } = await publishedCourse(prisma, client);
    await setMinimum(await admin(), 500).expect(200);
    await fund(id);
    await submit(cookie, {
      ...terms(id),
      method: 'BANK_TRANSFER',
      amountPiasters: 1100,
    }).expect(201);
    const workspace = await http().get(codes).set('Cookie', cookie).expect(200);
    expect(workspace.body).toMatchObject({ availablePiasters: 900 });
    await issue(cookie, lecture.id).expect(409);
    expect(await earnings(cookie)).toMatchObject({
      spendablePiasters: 900,
      batchDeductionsPiasters: 0,
    });
  });

  it('allows only one competing use of Earnings when issuance races a Payout Request', async () => {
    const { cookie, id, lecture } = await publishedCourse(prisma, client);
    await fund(id);
    await setMinimum(await admin(), 500).expect(200);
    const [payout, batch] = await Promise.all([
      submit(cookie, {
        ...terms(id),
        method: 'MOBILE_WALLET',
        amountPiasters: 1500,
      }),
      issue(cookie, lecture.id),
    ]);
    expect([payout.status, batch.status].sort()).toEqual([201, 409]);
    const balance = await earnings(cookie);
    expect(balance).toMatchObject(
      payout.status === 201
        ? {
            requestedPiasters: 1500,
            batchDeductionsPiasters: 0,
            spendablePiasters: 500,
          }
        : {
            requestedPiasters: 0,
            batchDeductionsPiasters: 902,
            spendablePiasters: 1098,
          },
    );
    const workspace = await http().get(codes).set('Cookie', cookie).expect(200);
    expect(workspace.body).toMatchObject({
      availablePiasters: balance.spendablePiasters,
    });
  });

  it('rejects stale, missing and unmet minimums, pending funds and excessive amounts', async () => {
    const { cookie, id } = await publishedCourse(prisma, client);
    const administrator = await admin();
    await fund(id, 2000, 'TEACHER_PENDING');
    await fund(id, 499);
    const initial = { ...terms(id), spendablePiasters: 499 };
    await submit(cookie, {
      ...initial,
      amountPiasters: 499,
      minimumPayoutPiasters: 499,
    }).expect(409);
    await setMinimum(administrator, 500).expect(200);
    await submit(cookie, initial).expect(409);
    await submit(cookie, terms(id)).expect(409);
    await fund(id, 1501);
    await submit(cookie, { ...terms(id), amountPiasters: 499 }).expect(409);
    await submit(cookie, { ...terms(id), amountPiasters: 2001 }).expect(409);
    await submit(cookie, { ...terms(id), amountPiasters: 500.5 }).expect(400);
    await submit(cookie, { ...terms(id), method: 'CASH' }).expect(400);
    await setMinimum(administrator, 400).expect(200);
    await submit(cookie, terms(id)).expect(409);
    expect(await earnings(cookie)).toMatchObject({
      pendingPiasters: 2000,
      spendablePiasters: 2000,
      payoutRequests: [],
    });
  });

  it('scopes requests to the approved Teacher and rejects two confirmations of the same balance', async () => {
    const { cookie, id } = await publishedCourse(prisma, client);
    const other = await publishedCourse(prisma, client, 'other');
    await setMinimum(await admin(), 500).expect(200);
    await fund(id);
    await fund(other.id);
    await submit(await client.signIn('student'), terms(id)).expect(403);
    await submit(other.cookie, terms(id)).expect(403);
    const results = await Promise.all([
      submit(cookie, terms(id)),
      submit(cookie, terms(id)),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await earnings(cookie)).payoutRequests).toHaveLength(1);
    expect(await earnings(other.cookie)).toMatchObject({
      spendablePiasters: 2000,
      requestedPiasters: 0,
      payoutRequests: [],
    });
  });

  if (process.env.WALLET_BROWSER === '1') {
    it('configures the minimum and confirms a monthly request in Chrome, including a lost response and reload', async () => {
      const { chromium } = await import('playwright-core');
      const { cookie, id } = await publishedCourse(prisma, client);
      await fund(id, 505);
      const administrator = await admin();
      await app.listen(3000, '127.0.0.1');
      const browser = await chromium.launch({ channel: 'chrome' });
      try {
        const page = await browser.newPage({
          viewport: { width: 375, height: 812 },
        });
        page.setDefaultTimeout(12000);
        const url = 'http://localhost:3001';
        const signIn = (cookie: string) =>
          page.context().addCookies([
            {
              name: 'ma3afer_access',
              value: cookie.slice('ma3afer_access='.length),
              url,
            },
          ]);
        await signIn(administrator);
        await page.goto(url + '/admin/payouts');
        await page.getByLabel('الحد الأدنى للسحب بالقرش').fill('٥٠٥');
        await page.getByRole('button', { name: 'حفظ الحد الأدنى' }).click();
        await page.getByText('تم حفظ الحد الأدنى للسحب.').waitFor();
        await signIn(cookie);
        await page.goto(url + '/teacher');
        const panel = page.getByRole('region', { name: 'سحب الأرباح الشهري' });
        await panel.getByLabel('مبلغ السحب بالجنيه').fill('٥٫٠٥');
        await panel.getByLabel('طريقة استلام الأرباح').selectOption('INSTAPAY');
        await panel.getByRole('button', { name: 'مراجعة طلب السحب' }).click();
        await page.route(
          '**/teacher/payout-requests',
          async (route) => {
            await route.fetch();
            await route.abort();
          },
          { times: 1 },
        );
        const confirm = panel.getByRole('button', { name: 'تأكيد طلب السحب' });
        await confirm.click();
        await panel.getByText(/أعد تأكيد الطلب نفسه/).waitFor();
        await confirm.click();
        await panel.getByText('قيد الطلب').waitFor();
        await page.reload();
        const item = panel.getByRole('listitem');
        await item.getByText('قيد الطلب').waitFor();
        expect(await item.count()).toBe(1);
        expect(await item.textContent()).toContain('5.05 ج.م · إنستا باي');
        expect(
          await panel.evaluate((el) => el.scrollWidth <= el.clientWidth),
        ).toBe(true);
        await panel
          .getByText('المبلغ المتاح للسحب أقل من الحد الأدنى.')
          .waitFor();
        await page.getByRole('button', { name: 'إدارة الأكواد' }).click();
        await page
          .getByRole('region', { name: 'أكواد المحتوى' })
          .getByText('0 ج.م')
          .waitFor();

        const pendingDashboard = await http()
          .get('/teacher/dashboard')
          .set('Cookie', cookie)
          .expect(200);
        await signIn(administrator);
        await page.goto(url + '/admin/payouts');
        const review = page.getByRole('region', {
          name: 'طلبات السحب قيد المراجعة',
        });
        await review.getByText('يوسف خالد').waitFor();
        expect(await review.getAttribute('dir')).toBe('rtl');
        await review.getByRole('button', { name: 'رفض' }).click();
        await review.getByRole('button', { name: 'تراجع' }).click();
        await review.getByRole('button', { name: 'موافقة' }).click();
        expect(await review.textContent()).toContain('5.05 ج.م');
        expect(await review.textContent()).toContain('إنستا باي');
        expect(await review.locator('time').getAttribute('datetime')).toBe(
          clock.now().toISOString(),
        );
        expect(
          await review.evaluate((el) => el.scrollWidth <= el.clientWidth),
        ).toBe(true);
        await review.getByRole('button', { name: 'تأكيد الموافقة' }).click();
        await review.getByText('لا توجد طلبات بانتظار المراجعة.').waitFor();

        await signIn(cookie);
        // The dashboard read may precede the decision while the inbox read follows it.
        await page.route('**/teacher/dashboard', (route) =>
          route.fulfill({
            contentType: 'application/json',
            body: pendingDashboard.text,
          }),
        );
        await page.goto(url + '/teacher');
        await item.getByText('قيد الطلب').waitFor();
        await page.unroute('**/teacher/dashboard');
        await page.getByRole('link', { name: 'عرض طلب السحب' }).click();
        await item.getByText('تمت الموافقة').waitFor();
        expect(
          await item.evaluate(
            (el) =>
              el.id === location.hash.slice(1) && document.activeElement === el,
          ),
        ).toBe(true);
        await page.reload();
        await panel.locator('li:focus').getByText('تمت الموافقة').waitFor();
      } finally {
        await browser.close();
      }
    }, 60000);
  }
});
