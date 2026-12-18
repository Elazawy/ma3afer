import { asPiasters, studentHomeResponseSchema } from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { LedgerService } from '../src/ledger/ledger.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

describe('Student phone verification (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const clock = new FakeClock();
  const whatsapp = { sendCode: jest.fn<Promise<void>, [string, string]>() };

  beforeAll(async () => {
    app = await createTestApp({ googleOAuthClient: google, clock, whatsapp });
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    await resetTestDatabase(app.get(PrismaService));
    whatsapp.sendCode.mockReset().mockResolvedValue(undefined);
  });
  afterAll(async () => {
    await app.close();
  });

  async function profile(cookie: string) {
    const res = await request(app.getHttpServer())
      .get('/student/home')
      .set('Cookie', cookie)
      .expect(200);
    return studentHomeResponseSchema.parse(res.body).profile;
  }

  it('verifies the onboarding number once and remembers it in a new session', async () => {
    const { cookie, profileId } = await client.student('owner');
    const phone = '+201012345678';
    await client.wallet(cookie).expect(200);
    expect(whatsapp.sendCode).not.toHaveBeenCalled();
    await client
      .requestCode(cookie)
      .send({ phone: '01500000000' })
      .expect('Cache-Control', 'no-store')
      .expect(200, { profileId, phone, phoneVerified: false });
    expect(whatsapp.sendCode).toHaveBeenCalledWith(
      phone,
      expect.stringMatching(/^\d{6}$/),
    );
    const code = whatsapp.sendCode.mock.calls[0][1];
    await client
      .confirm(cookie, code)
      .expect(200, { profileId, phone, phoneVerified: true });
    const next = await client.signIn('owner');
    expect(await profile(next)).toMatchObject({ phone, phoneVerified: true });
    await client
      .requestCode(next)
      .expect(200, { profileId, phone, phoneVerified: true });
    expect(whatsapp.sendCode).toHaveBeenCalledTimes(1);
  });

  it('rejects cross-account, incorrect, expired and reused codes but allows retry', async () => {
    const owner = await client.student('owner');
    const other = await client.student('other', '01111111111');
    await client.requestCode(owner.cookie).expect(200);
    const first = whatsapp.sendCode.mock.calls[0][1];
    await client.confirm(other.cookie, first).expect(400);
    expect((await profile(other.cookie)).phoneVerified).toBe(false);
    clock.advanceMs(5 * 60_000);
    await client.confirm(owner.cookie, first).expect(400);
    await client.requestCode(owner.cookie).expect(200);
    const next = whatsapp.sendCode.mock.calls[1][1];
    const wrong = next === '000000' ? '111111' : '000000';
    await client.confirm(owner.cookie, wrong).expect(400);
    expect((await profile(owner.cookie)).phoneVerified).toBe(false);
    await client.confirm(owner.cookie, next).expect(200);
    await client.confirm(owner.cookie, next).expect(400);
  });

  it('allows just one concurrent claim of a normalized number and directs the other Student to support', async () => {
    const a = await client.student('first', '٠١٠ ١٢٣٤ ٥٦٧٨');
    const b = await client.student('second', '+20 (10) 1234-5678');
    await client.requestCode(a.cookie).expect(200);
    await client.requestCode(b.cookie).expect(200);
    const results = await Promise.all(
      [a, b].map(({ cookie }, i) =>
        client.confirm(cookie, whatsapp.sendCode.mock.calls[i][1]),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const conflict = results.find((r) => r.status === 409)!;
    expect(conflict.body).toMatchObject({ code: 'PHONE_ALREADY_CLAIMED' });
    expect(conflict.text).toContain('الدعم');
    for (const [i, owner] of [a, b].entries()) {
      expect((await profile(owner.cookie)).phoneVerified).toBe(
        results[i].status === 200,
      );
    }
  });

  it('limits concurrent sends and guesses, then lets the Student request a fresh code', async () => {
    const { cookie } = await client.student('limited');
    const results = await Promise.all([
      client.requestCode(cookie),
      client.requestCode(cookie),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 429]);
    expect(whatsapp.sendCode).toHaveBeenCalledTimes(1);
    const first = whatsapp.sendCode.mock.calls[0][1];
    const wrong = first === '123456' ? '654321' : '123456';
    await Promise.all(
      Array.from({ length: 5 }, () =>
        client.confirm(cookie, wrong).expect(400),
      ),
    );
    await client.confirm(cookie, first).expect(400);
    clock.advanceMs(60_000);
    await client.requestCode(cookie).expect(200);
    await client
      .confirm(cookie, whatsapp.sendCode.mock.calls[1][1])
      .expect(200);
  });

  it('keeps a failed delivery unusable, hides provider details and permits retry', async () => {
    const { cookie } = await client.student('retry');
    whatsapp.sendCode.mockRejectedValueOnce(
      new Error('private provider details'),
    );
    const response = await client.requestCode(cookie).expect(503);
    expect(response.text).not.toContain('private provider details');
    await client
      .confirm(cookie, whatsapp.sendCode.mock.calls[0][1])
      .expect(400);
    await client.requestCode(cookie).expect(200);
    await client
      .confirm(cookie, whatsapp.sendCode.mock.calls[1][1])
      .expect(200);
  });

  it('blocks Wallet changes before verification and permits later transactions without new codes', async () => {
    const { cookie, id: userId } = await client.student('buyer');
    const ledger = app.get(LedgerService);
    const topUp = () =>
      ledger.post('شحن المحفظة', [
        { kind: 'PAYMOB_CLEARING', amountPiasters: asPiasters(-1000) },
        { kind: 'STUDENT_WALLET', userId, amountPiasters: asPiasters(1000) },
      ]);
    const purchase = () =>
      ledger.post('شراء محاضرة', [
        { kind: 'STUDENT_WALLET', userId, amountPiasters: asPiasters(-100) },
        { kind: 'PLATFORM_REVENUE', amountPiasters: asPiasters(100) },
      ]);
    const required = { response: { code: 'VERIFIED_PHONE_REQUIRED' } };
    await expect(topUp()).rejects.toMatchObject(required);
    await client.requestCode(cookie).expect(200);
    await expect(purchase()).rejects.toMatchObject(required);
    await client.wallet(cookie).expect(200, {
      balancePiasters: 0,
      activity: [],
    });
    await client
      .confirm(cookie, whatsapp.sendCode.mock.calls[0][1])
      .expect(200);
    await topUp();
    await purchase();
    const response = await client.wallet(cookie).expect(200);
    expect(response.body).toMatchObject({ balancePiasters: 900 });
    expect(whatsapp.sendCode).toHaveBeenCalledTimes(1);
  });

  it('does not transfer a challenge or a Verified Phone to a changed onboarding number', async () => {
    const { cookie, id: userId } = await client.student('change');
    // Simulate an administrative correction. Students cannot edit the number by HTTP.
    const correct = (phone: string) =>
      app.get(PrismaService).studentProfile.update({
        where: { userId },
        data: { phone },
      });
    await client.requestCode(cookie).expect(200);
    await correct('+201100001111');
    await client
      .confirm(cookie, whatsapp.sendCode.mock.calls[0][1])
      .expect(400);
    clock.advanceMs(60_000);
    await client.requestCode(cookie).expect(200);
    await client
      .confirm(cookie, whatsapp.sendCode.mock.calls[1][1])
      .expect(200);
    await correct('+201200002222');
    expect((await profile(cookie)).phoneVerified).toBe(false);
  });

  it('refuses anonymous, incomplete, Teacher and untrusted requests before sending', async () => {
    await request(app.getHttpServer())
      .post('/student/phone-verification/request')
      .expect(401);
    const teacher = await client.signIn('teacher');
    await client.requestCode(teacher).expect(403);
    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', teacher)
      .expect(200);
    await client.requestCode(teacher).expect(403);
    const owner = await client.student('owner');
    await client
      .requestCode(owner.cookie)
      .set('Origin', 'https://untrusted.test')
      .expect(403);
    expect(whatsapp.sendCode).not.toHaveBeenCalled();
  });
});
