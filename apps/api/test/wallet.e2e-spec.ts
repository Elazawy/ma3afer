import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  asPiasters,
  type Piasters,
  studentHomeResponseSchema,
  teacherOnboardingResponseSchema,
} from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { GRADE_IDS, TRACK_IDS } from '../src/catalog/academic-catalog.seed';
import { LedgerService } from '../src/ledger/ledger.service';
import type { Prisma } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  FakeGoogleOAuthClient,
  completeGoogleSignInFlow,
} from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { resetTestDatabase } from './helpers/test-database';

describe('Student Wallet and Ledger (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const google = new FakeGoogleOAuthClient();

  beforeAll(async () => {
    app = await createTestApp({ googleOAuthClient: google });
    prisma = app.get(PrismaService);
  });
  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });
  afterAll(async () => {
    await app.close();
  });

  async function signIn(name: string) {
    const login = await completeGoogleSignInFlow(app, google, name, {
      providerId: name,
      email: name + '@mo3afer.com',
      emailVerified: true,
      displayName: 'يوسف خالد',
      avatarUrl: null,
    });
    return 'ma3afer_access=' + login.accessCookie.value;
  }

  async function student(name: string) {
    const cookie = await signIn(name);
    const response = await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', cookie)
      .send({
        fullNameAr: 'يوسف خالد',
        phone: '01012345678',
        parentPhone: '01555551234',
        gradeId: GRADE_IDS.SECONDARY_2,
        trackId: TRACK_IDS.BACCALAUREATE_ENGINEERING_CS,
        governorate: 'ALEXANDRIA',
      })
      .expect(201);
    return {
      cookie,
      id: studentHomeResponseSchema.parse(response.body).user.id,
    };
  }

  function wallet(cookie: string) {
    return request(app.getHttpServer())
      .get('/student/wallet')
      .set('Cookie', cookie);
  }

  it('shows a new Student an empty Wallet and requires completed Student onboarding', async () => {
    await request(app.getHttpServer()).get('/student/wallet').expect(401);
    const teacher = await signIn('teacher');
    await wallet(teacher).expect(403);
    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', teacher)
      .expect(200);
    await wallet(teacher).expect(403);
    const owner = await student('new');
    await wallet(owner.cookie)
      .expect('Cache-Control', 'no-store')
      .expect(200, { balancePiasters: 0, activity: [] });
  });

  async function fundAndSpend(userId: string) {
    const ledger = app.get(LedgerService);
    const topUp = await ledger.post('شحن المحفظة', [
      { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-12550) },
      { kind: 'STUDENT_WALLET', userId, amountPiasters: asPiasters(12550) },
    ]);
    const purchase = await ledger.post('شراء محاضرة', [
      { kind: 'STUDENT_WALLET', userId, amountPiasters: asPiasters(-3025) },
      { kind: 'PLATFORM_REVENUE', amountPiasters: asPiasters(3025) },
    ]);
    return { topUp, purchase };
  }

  if (process.env.WALLET_BROWSER === '1') {
    it('shows the PostgreSQL balance on Student home after a browser reload', async () => {
      const { chromium } = await import('playwright-core');
      const owner = await student('browser');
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
        const panel = page.getByRole('region', { name: 'المحفظة' });
        await panel.getByText('0', { exact: true }).waitFor();
        expect(await page.locator('html').getAttribute('dir')).toBe('rtl');
        await fundAndSpend(owner.id);
        await page.reload();
        for (const value of ['95.25', '-30.25', '+125.50']) {
          await panel.getByText(value, { exact: true }).waitFor();
        }
      } finally {
        await browser.close();
      }
    }, 60000);
  }

  it('reloads only the signed-in Student’s credits and debits even with a forged owner', async () => {
    const owner = await student('owner');
    const other = await student('other');
    const { topUp, purchase } = await fundAndSpend(owner.id);
    const expected = {
      balancePiasters: 9525,
      activity: [
        {
          transactionId: purchase.id,
          postedAt: purchase.postedAt.toISOString(),
          descriptionAr: 'شراء محاضرة',
          amountPiasters: -3025,
        },
        {
          transactionId: topUp.id,
          postedAt: topUp.postedAt.toISOString(),
          descriptionAr: 'شحن المحفظة',
          amountPiasters: 12550,
        },
      ],
    };
    await wallet(owner.cookie).expect(200, expected);
    await wallet(other.cookie)
      .query({ userId: owner.id, studentId: owner.id })
      .expect(200, { balancePiasters: 0, activity: [] });
    await wallet(owner.cookie)
      .query({ userId: other.id })
      .expect(200, expected);
  });

  it('rolls back the entire posting on a mismatch, missing leg, or invalid entry', async () => {
    const owner = await student('rollback');
    const ledger = app.get(LedgerService);
    // Include malformed input from an untyped caller.
    for (const credit of [999, 0, 1000.5]) {
      await expect(
        ledger.post('شحن المحفظة', [
          { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-1000) },
          {
            kind: 'STUDENT_WALLET',
            userId: owner.id,
            amountPiasters: credit as Piasters,
          },
        ]),
      ).rejects.toThrow();
    }
    await expect(ledger.post('قيد ناقص', [])).rejects.toThrow();
    await expect(
      ledger.post('قيد ناقص', [
        { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-1000) },
      ]),
    ).rejects.toThrow();
    await wallet(owner.cookie).expect(200, {
      balancePiasters: 0,
      activity: [],
    });
    expect(await prisma.ledgerTransaction.count()).toBe(0);
    expect(await prisma.ledgerEntry.count()).toBe(0);
    expect(await prisma.ledgerAccount.count()).toBe(0);
  });

  it('rejects direct changes to posted entries, their owner, and the original event', async () => {
    const owner = await student('original');
    const other = await student('other');
    const posting = await app.get(LedgerService).post('شحن المحفظة', [
      { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-5000) },
      {
        kind: 'STUDENT_WALLET',
        userId: owner.id,
        amountPiasters: asPiasters(5000),
      },
    ]);
    const where = { transactionId: posting.id };
    await expect(
      prisma.ledgerEntry.updateMany({
        where,
        data: { amountPiasters: 1 },
      }),
    ).rejects.toThrow();
    await expect(prisma.ledgerEntry.deleteMany({ where })).rejects.toThrow();
    await expect(
      prisma.ledgerAccount.updateMany({
        where: { userId: owner.id },
        data: { userId: other.id },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.ledgerTransaction.update({
        where: { id: posting.id },
        data: { entryCount: 4 },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.$transaction(async (tx) => {
        for (const kind of ['PLATFORM_REVENUE', 'PAYOUT_CLEARING'] as const) {
          const account = await tx.ledgerAccount.create({ data: { kind } });
          await tx.ledgerEntry.create({
            data: {
              transactionId: posting.id,
              accountId: account.id,
              amountPiasters: kind === 'PLATFORM_REVENUE' ? 1 : -1,
            },
          });
        }
      }),
    ).rejects.toThrow();
    await expect(prisma.$executeRaw`TRUNCATE ledger_entries`).rejects.toThrow();
    const response = await wallet(owner.cookie).expect(200);
    expect(response.body).toMatchObject({
      balancePiasters: 5000,
      activity: [{ amountPiasters: 5000 }],
    });
  });

  it('keeps personal Ledger Accounts tied to the right role and clearing accounts ownerless', async () => {
    const owner = await student('wrong-role');
    for (const data of [
      { kind: 'STUDENT_WALLET' },
      { kind: 'TEACHER_PENDING', userId: owner.id },
      { kind: 'PAYOUT_CLEARING', userId: owner.id },
    ] as const) {
      await expect(prisma.ledgerAccount.create({ data })).rejects.toThrow();
    }
  });

  const sql = readFileSync(
    join(__dirname, '../prisma/reconcile-ledger.sql'),
    'utf8',
  );
  const reconcile = (client: Prisma.TransactionClient = prisma) =>
    client.$queryRawUnsafe<
      Array<{
        scope: string;
        valid: boolean | null;
        kind: string | null;
        user_id: string | null;
        net_piasters: bigint;
      }>
    >(sql);

  it('flags a missing set of entries before PostgreSQL rolls back the posting', async () => {
    let flagged = false;
    const incomplete = prisma.$transaction(async (tx) => {
      await tx.ledgerTransaction.create({
        data: { entryCount: 2, descriptionAr: 'قيد ناقص' },
      });
      const rows = await reconcile(tx);
      flagged = rows.some(
        (row) => row.scope === 'transaction' && row.valid === false,
      );
    });
    await expect(incomplete).rejects.toThrow();
    expect(flagged).toBe(true);
  });

  it('reconciles every transaction and the whole Ledger without netting away individual balances', async () => {
    const owner = await student('buyer');
    const teacher = await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', await signIn('seller'))
      .expect(200);
    const teacherId = teacherOnboardingResponseSchema.parse(teacher.body).user
      .id;
    const ledger = app.get(LedgerService);
    await ledger.post('شحن المحفظة', [
      { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-10000) },
      {
        kind: 'STUDENT_WALLET',
        userId: owner.id,
        amountPiasters: asPiasters(10000),
      },
    ]);
    await ledger.post('كود شحن', [
      { kind: 'RECHARGE_CODE_LIABILITY', amountPiasters: asPiasters(-2500) },
      {
        kind: 'STUDENT_WALLET',
        userId: owner.id,
        amountPiasters: asPiasters(2500),
      },
    ]);
    await ledger.post('شراء باقة', [
      {
        kind: 'STUDENT_WALLET',
        userId: owner.id,
        amountPiasters: asPiasters(-6000),
      },
      {
        kind: 'TEACHER_PENDING',
        userId: teacherId,
        amountPiasters: asPiasters(5400),
      },
      { kind: 'PLATFORM_REVENUE', amountPiasters: asPiasters(600) },
    ]);
    await ledger.post('إتاحة أرباح', [
      {
        kind: 'TEACHER_PENDING',
        userId: teacherId,
        amountPiasters: asPiasters(-4000),
      },
      {
        kind: 'TEACHER_AVAILABLE',
        userId: teacherId,
        amountPiasters: asPiasters(4000),
      },
    ]);
    await ledger.post('سحب أرباح', [
      {
        kind: 'TEACHER_AVAILABLE',
        userId: teacherId,
        amountPiasters: asPiasters(-3000),
      },
      { kind: 'PAYOUT_CLEARING', amountPiasters: asPiasters(3000) },
    ]);

    const report = await reconcile();
    expect(await reconcile()).toEqual(report);
    const transactions = report.filter((r) => r.scope === 'transaction');
    expect(transactions.every((row) => row.valid)).toBe(true);
    expect(transactions.map((r) => r.net_piasters)).toEqual([
      0n,
      0n,
      0n,
      0n,
      0n,
    ]);
    expect(report.find((r) => r.scope === 'total')?.net_piasters).toBe(0n);
    expect(
      report
        .filter((r) => r.scope === 'account')
        .map((r) => [r.kind, r.user_id, r.net_piasters]),
    ).toEqual([
      ['PAYMOB_CLEARING', null, -10000n],
      ['PAYOUT_CLEARING', null, 3000n],
      ['PLATFORM_REVENUE', null, 600n],
      ['RECHARGE_CODE_LIABILITY', null, -2500n],
      ['STUDENT_WALLET', owner.id, 6500n],
      ['TEACHER_AVAILABLE', teacherId, 1000n],
      ['TEACHER_PENDING', teacherId, 1400n],
    ]);
  });
});
