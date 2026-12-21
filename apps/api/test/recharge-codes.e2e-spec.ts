import { execFileSync } from 'node:child_process';
import {
  rechargeCodeBatchSchema,
  studentWalletSchema,
  teacherOnboardingResponseSchema,
} from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { NotificationEmails } from '../src/notifications/notification-emails';
import { FakeEmailClient } from './helpers/fake-email-client';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

const path = '/admin/recharge-code-batches';
const input = { valuePiasters: 12550, quantity: 3, expiresOn: '2027-01-31' };

describe('Recharge Codes (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  let admin: string;
  const google = new FakeGoogleOAuthClient();
  const start = new Date('2026-12-18T21:59:59Z');
  const clock = new FakeClock(start);
  const email = new FakeEmailClient();
  const whatsapp = {
    sendCode: jest
      .fn<Promise<void>, [string, string]>()
      .mockResolvedValue(undefined),
  };
  const http = () => request(app.getHttpServer());
  const issue = (body: object = input) =>
    http().post(path).set('Cookie', admin).send(body);

  beforeAll(async () => {
    app = await createTestApp({
      googleOAuthClient: google,
      clock,
      whatsapp,
      email,
    });
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    clock.advanceMs(start.getTime() - clock.now().getTime());
    email.reset();
    await resetTestDatabase(prisma);
    admin = await client.signIn('admin');
    await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
  });
  afterAll(async () => {
    await app.close();
  });

  const redeemPath = '/student/recharge-codes/redeem';
  const redeem = (cookie: string, code: string) =>
    http().post(redeemPath).set('Cookie', cookie).send({ code });
  const emptyWallet = { balancePiasters: 0, activity: [] };

  async function issueBatch(overrides: object = {}) {
    const response = await issue({ ...input, ...overrides }).expect(201);
    return rechargeCodeBatchSchema.parse(response.body);
  }

  it('leaves the code and Wallet untouched before, during and after unsuccessful phone verification', async () => {
    const { cookie } = await client.student('student');
    const batch = await issueBatch();
    const { code } = batch.codes[0];
    await http().post(redeemPath).send({ code }).expect(401);
    await redeem(admin, code).expect(403);
    const blocked = async () => {
      const response = await redeem(cookie, code).expect(403);
      expect(response.body).toMatchObject({ code: 'VERIFIED_PHONE_REQUIRED' });
    };
    await blocked();
    await client.requestCode(cookie).expect(200);
    await blocked();
    const otp = whatsapp.sendCode.mock.calls.at(-1)![1];
    await client
      .confirm(cookie, otp === '000000' ? '111111' : '000000')
      .expect(400);
    await blocked();
    await client.wallet(cookie).expect(200, emptyWallet);
    await email.expectNoConfirmation(app, cookie);
    await http()
      .get(path + '/' + batch.id)
      .set('Cookie', admin)
      .expect(200, batch);
  });

  async function verifiedStudent(name: string, phone?: string) {
    const student = await client.student(name, phone);
    await client.requestCode(student.cookie).expect(200);
    await client
      .confirm(student.cookie, whatsapp.sendCode.mock.calls.at(-1)![1])
      .expect(200);
    return student;
  }

  async function onboardTeacher() {
    const teacher = await client.signIn('teacher');
    const onboarding = await http()
      .post('/onboarding/teacher')
      .set('Cookie', teacher)
      .expect(200);
    const teacherId = teacherOnboardingResponseSchema.parse(onboarding.body)
      .user.id;
    return { teacher, teacherId };
  }

  if (process.env.WALLET_BROWSER === '1') {
    it('opens Wallet activity from the RTL confirmation after redemption and reload', async () => {
      const { chromium } = await import('playwright-core');
      const owner = await verifiedStudent('browser');
      const { codes } = await issueBatch();
      await app.listen(3000, '127.0.0.1');
      const browser = await chromium.launch({ channel: 'chrome' });
      try {
        const page = await browser.newPage({
          viewport: { width: 375, height: 812 },
        });
        await page.context().addCookies([
          {
            name: 'ma3afer_access',
            value: owner.cookie.slice('ma3afer_access='.length),
            url: 'http://localhost:3001',
          },
        ]);
        await page.goto('http://localhost:3001/student');
        await page.getByLabel('كود الشحن', { exact: true }).fill(codes[0].code);
        await page.getByRole('button', { name: 'اشحن بالكود' }).click();
        const inbox = page.getByRole('region', { name: 'الإشعارات' });
        const confirmation = inbox.getByText('تم شحن محفظتك بمبلغ 125.50 ج.م.');
        await confirmation.waitFor({ timeout: 5000 });
        expect(await inbox.getAttribute('dir')).toBe('rtl');
        await page.reload();
        await confirmation.waitFor();
        await page.getByText('سجل الحركات', { exact: true }).click();
        await inbox.getByRole('link', { name: 'عرض سجل المحفظة' }).click();
        await page.waitForURL('**/student#wallet-activity');
        const receipt = page.locator('#wallet-activity').getByText('+125.50');
        await receipt.waitFor();
        await page.reload();
        await receipt.waitFor();
        await page.waitForFunction(
          () => {
            const activity = document.getElementById('wallet-activity');
            if (!activity) return false;
            const { top, bottom } = activity.getBoundingClientRect();
            return top >= 0 && bottom <= window.innerHeight;
          },
          undefined,
          { timeout: 5000 },
        );
      } finally {
        await browser.close();
      }
    }, 60000);
  }

  it('credits the fixed amount against Recharge Code Liability and keeps the receipt linked to the tagged batch', async () => {
    const { teacherId } = await onboardTeacher();
    await prisma.teacherApplication.create({
      data: { userId: teacherId, status: 'APPROVED' },
    });
    const batch = await issueBatch({ teacherId, expiresOn: '2026-12-18' });
    const { code } = batch.codes[0];
    const student = await verifiedStudent('owner');
    await redeem(student.cookie, code)
      .set('Origin', 'https://example.org')
      .expect(403);
    await http()
      .post(redeemPath)
      .set('Cookie', student.cookie)
      .send({ code, valuePiasters: 99999, userId: teacherId })
      .expect(400);
    const result = await redeem(student.cookie, ' ' + code.toLowerCase() + ' ')
      .expect('Cache-Control', 'no-store')
      .expect(201);
    const wallet = studentWalletSchema.parse(result.body);
    expect(wallet).toMatchObject({
      balancePiasters: 12550,
      activity: [
        {
          amountPiasters: 12550,
          descriptionAr: 'شحن المحفظة بكود شحن',
          topUpMethod: 'RECHARGE_CODE',
        },
      ],
    });
    await client.wallet(student.cookie).expect(200, wallet);
    const [posting] = await prisma.ledgerTransaction.findMany({
      include: {
        entries: {
          include: { account: true },
          orderBy: { amountPiasters: 'asc' },
        },
        rechargeCode: { include: { batch: true } },
      },
    });
    expect(posting).toMatchObject({
      id: wallet.activity[0].transactionId,
      rechargeCode: {
        code,
        redeemedById: student.id,
        redeemedAt: clock.now(),
        batch: { id: batch.id, teacherId },
      },
      entries: [
        {
          amountPiasters: -12550,
          account: { kind: 'RECHARGE_CODE_LIABILITY', userId: null },
        },
        {
          amountPiasters: 12550,
          account: { kind: 'STUDENT_WALLET', userId: student.id },
        },
      ],
    });
  });

  it('credits only one of two competing Students, even when the winner retries', async () => {
    const students = [
      await verifiedStudent('a'),
      await verifiedStudent('b', '01111111111'),
    ];
    const batch = await issueBatch();
    const { code } = batch.codes[0];
    const results = await Promise.all(
      students.map(({ cookie }) => redeem(cookie, code)),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const winner = results.findIndex((r) => r.status === 201);
    const loser = 1 - winner;
    expect(results[loser].body).toMatchObject({
      code: 'RECHARGE_CODE_REDEEMED',
    });
    await redeem(students[winner].cookie, code).expect(409);
    await client
      .wallet(students[winner].cookie)
      .expect(200, studentWalletSchema.parse(results[winner].body));
    await client.wallet(students[loser].cookie).expect(200, emptyWallet);
    const inbox = await client
      .notifications(students[winner].cookie)
      .expect(200);
    expect(inbox.body).toMatchObject([
      { messageAr: 'تم شحن محفظتك بمبلغ 125.50 ج.م.' },
    ]);
    await client.notifications(students[loser].cookie).expect(200, []);
    await client.notifications(admin).expect(403);
    await app.get(NotificationEmails).run(new Date());
    expect(email.send.mock.calls).toHaveLength(1);
    const [message] = email.send.mock.calls[0];
    expect(message.to).toBe(winner === 0 ? 'a@mo3afer.com' : 'b@mo3afer.com');
    expect(message.text).toContain('تم شحن محفظتك بمبلغ 125.50 ج.م.');
    expect(await prisma.ledgerTransaction.count()).toBe(1);
    expect(await prisma.ledgerEntry.count()).toBe(2);
  });

  it('distinguishes invalid, revoked and expired codes without a Top-Up', async () => {
    const { cookie } = await verifiedStudent('owner');
    const batch = await issueBatch();
    await http()
      .post(path + '/' + batch.id + '/revoke')
      .set('Cookie', admin)
      .expect(200);
    const expired = await issueBatch({ expiresOn: '2026-12-18' });
    clock.advanceMs(1000);
    for (const [code, status, reason] of [
      ['RC-AAAAA-AAAAA-AAAAA-AAAAA', 400, 'INVALID_RECHARGE_CODE'],
      [batch.codes[0].code, 409, 'RECHARGE_CODE_REVOKED'],
      [expired.codes[0].code, 409, 'RECHARGE_CODE_EXPIRED'],
    ] as const) {
      const result = await redeem(cookie, code).expect(status);
      expect(result.body).toMatchObject({ code: reason });
      expect(result.text).toMatch(/\p{Script=Arabic}/u);
    }
    await client.wallet(cookie).expect(200, emptyWallet);
    await email.expectNoConfirmation(app, cookie);
    expect(await prisma.ledgerEntry.count()).toBe(0);
  });

  it('rolls back redemption and the Wallet together if PostgreSQL rejects the posting at commit', async () => {
    const { cookie } = await verifiedStudent('owner');
    const batch = await issueBatch();
    const { code } = batch.codes[0];
    // Fail only after both the code and the Ledger Entries have been written.
    await prisma.$executeRaw`
      CREATE CONSTRAINT TRIGGER fail_top_up AFTER INSERT ON ledger_entries
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation()
    `;
    try {
      await redeem(cookie, code).expect(500);
    } finally {
      await prisma.$executeRaw`DROP TRIGGER fail_top_up ON ledger_entries`;
    }
    await http()
      .get(path + '/' + batch.id)
      .set('Cookie', admin)
      .expect(200, batch);
    await client.wallet(cookie).expect(200, emptyWallet);
    await email.expectNoConfirmation(app, cookie);
    expect(await prisma.ledgerTransaction.count()).toBe(0);
    expect(await prisma.ledgerEntry.count()).toBe(0);
    await redeem(cookie, code).expect(201);
  });

  it('issues distinct active codes without a Teacher and reloads the original batch', async () => {
    const response = await issue()
      .expect('Cache-Control', 'no-store')
      .expect(201);
    const batch = rechargeCodeBatchSchema.parse(response.body);
    expect(batch).toMatchObject({ ...input, teacherId: null });
    expect(batch.codes).toHaveLength(3);
    expect(new Set(batch.codes.map((item) => item.code)).size).toBe(3);
    for (const item of batch.codes) {
      expect(item.status).toBe('ACTIVE');
      expect(item.code).toMatch(/^RC-[A-Z2-9-]{20,}$/);
    }
    await http()
      .get(path + '/' + batch.id)
      .set('Cookie', admin)
      .expect('Cache-Control', 'no-store')
      .expect(200, batch);
    const list = await http().get(path).set('Cookie', admin).expect(200);
    expect(list.body).toEqual({
      batches: [
        {
          ...input,
          teacherId: null,
          id: batch.id,
          createdAt: batch.createdAt,
        },
      ],
    });
  });

  it('rejects invalid amounts, counts, dates and non-Teacher tags without issuing codes', async () => {
    const student = await client.student('student');
    for (const invalid of [
      { valuePiasters: 0 },
      { valuePiasters: 1.5 },
      { valuePiasters: 2147483648 },
      { quantity: -1 },
      { quantity: 1.5 },
      { quantity: 1001 },
      { expiresOn: '2027-02-29' },
      { expiresOn: undefined },
      { expiresOn: '2026-12-17' },
      { teacherId: 'invalid' },
      { teacherId: student.id },
    ]) {
      await issue({ ...input, ...invalid }).expect(400);
    }
    await issue().set('Origin', 'https://example.org').expect(403);
    await http().get(path).set('Cookie', admin).expect(200, { batches: [] });
  });

  it('revokes only active codes, leaving previous redemptions intact even after expiry', async () => {
    const response = await issue({ ...input, expiresOn: '2026-12-18' }).expect(
      201,
    );
    const batch = rechargeCodeBatchSchema.parse(response.body);
    const url = path + '/' + batch.id;
    const revoke = () =>
      http()
        .post(url + '/revoke')
        .set('Cookie', admin);
    await revoke().set('Origin', 'https://example.org').expect(403);
    const student = await verifiedStudent('student');
    await redeem(student.cookie, batch.codes[0].code).expect(201);
    const expected = {
      ...batch,
      codes: batch.codes.map(({ code }, i) => ({
        code,
        status: i === 0 ? 'REDEEMED' : 'REVOKED',
      })),
    };
    await revoke().expect(200, expected);
    await revoke().expect(200, expected);
    clock.advanceMs(1000);
    await http().get(url).set('Cookie', admin).expect(200, expected);
  });

  it('expires unused codes at Cairo midnight and never revokes expired codes', async () => {
    const response = await issue({ ...input, expiresOn: '2026-12-18' }).expect(
      201,
    );
    const batch = rechargeCodeBatchSchema.parse(response.body);
    const url = path + '/' + batch.id;
    await http().get(url).set('Cookie', admin).expect(200, batch);
    clock.advanceMs(1000);
    const expired = {
      ...batch,
      codes: batch.codes.map(({ code }) => ({ code, status: 'EXPIRED' })),
    };
    await http().get(url).set('Cookie', admin).expect(200, expired);
    await http()
      .post(url + '/revoke')
      .set('Cookie', admin)
      .expect(200, expired);
  });

  it('keeps the Teacher tag without granting access to Students, Teachers or anonymous visitors', async () => {
    const { teacher, teacherId } = await onboardTeacher();
    const tagged = { ...input, teacherId };
    await issue(tagged).expect(400);
    await prisma.teacherApplication.create({
      data: { userId: teacherId, status: 'APPROVED' },
    });
    const response = await issue(tagged).expect(201);
    expect(response.body).toMatchObject(tagged);
    const batch = rechargeCodeBatchSchema.parse(response.body);
    const url = path + '/' + batch.id;
    const student = await client.student('student');
    for (const cookie of [undefined, student.cookie, teacher]) {
      for (const req of [
        http().get(path),
        http().post(path).send(tagged),
        http().get(url),
        http().get(url + '/csv'),
        http().get(url + '/pdf'),
        http().post(url + '/revoke'),
      ]) {
        if (cookie) req.set('Cookie', cookie);
        await req.expect(cookie ? 403 : 401);
      }
    }
    await http().get(url).set('Cookie', admin).expect(200, batch);
    await http()
      .post(url + '/revoke')
      .set('Cookie', admin)
      .expect(200, {
        ...batch,
        codes: batch.codes.map(({ code }) => ({ code, status: 'REVOKED' })),
      });
  });

  it('re-exports the issued codes, EGP values and dates as CSV and a printable multi-page PDF', async () => {
    const response = await issue({ ...input, quantity: 17 }).expect(201);
    const batch = rechargeCodeBatchSchema.parse(response.body);
    const url = path + '/' + batch.id;
    const download = (extension: string) =>
      http()
        .get(url + '/' + extension)
        .set('Cookie', admin)
        .expect(200)
        .expect('Cache-Control', 'no-store')
        .expect(
          'Content-Disposition',
          'attachment; filename="recharge-' + batch.id + '.' + extension + '"',
        );
    for (let attempt = 0; attempt < 2; attempt++) {
      const csv = await download('csv').expect('Content-Type', /text\/csv/);
      expect(csv.text.trim().split('\r\n')).toEqual([
        'code,value_egp,expires_on,status',
        ...batch.codes.map(({ code }) => code + ',125.50,2027-01-31,ACTIVE'),
      ]);
      const pdf = await download('pdf').expect(
        'Content-Type',
        /application\/pdf/,
      );
      const { text, totalPages } = readPdf(pdf.body as Buffer);
      expect(totalPages).toBeGreaterThan(1);
      expect(text).toMatch(/\p{Script=Arabic}/u);
      expect(text.match(/RC-[A-Z2-9-]+/g)).toEqual(
        batch.codes.map(({ code }) => code),
      );
      expect(text.match(/125\.50 EGP/g)).toHaveLength(17);
      expect(text.match(/2027-01-31/g)).toHaveLength(17);
    }
    await http().get(url).set('Cookie', admin).expect(200, batch);
  });
});

// Run the ESM-only PDF reader outside Jest's CommonJS runtime.
function readPdf(input: Buffer) {
  const output = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
    import { readFileSync } from 'node:fs';
    import { extractText } from 'unpdf';
    const result = await extractText(new Uint8Array(readFileSync(0)), { mergePages:true });
    process.stdout.write(JSON.stringify(result));
  `,
    ],
    { input, encoding: 'utf8' },
  );
  return JSON.parse(output) as { text: string; totalPages: number };
}
