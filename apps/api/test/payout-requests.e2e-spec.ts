import { randomUUID } from 'node:crypto';
import {
  asPiasters,
  payoutRequestSchema,
  teacherDashboardResponseSchema,
} from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { LedgerService } from '../src/ledger/ledger.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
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
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp({
      googleOAuthClient: google,
      clock: new FakeClock(now),
    });
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await app.close();
  });

  async function admin() {
    const cookie = await client.signIn('admin');
    await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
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
      } finally {
        await browser.close();
      }
    }, 60000);
  }
});
