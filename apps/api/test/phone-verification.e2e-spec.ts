import {
  asPiasters,
  rechargeCodeBatchSchema,
  studentHomeResponseSchema,
} from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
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

  async function signInAdmin() {
    const cookie = await client.signIn('admin');
    const { user } = await promoteUserToAdmin(
      app.get(PrismaService),
      'admin@mo3afer.com',
    );
    return { cookie, id: user.id };
  }

  async function send(cookie: string) {
    await client.requestCode(cookie).expect(200);
    return whatsapp.sendCode.mock.calls.at(-1)![1];
  }

  async function blockedClaim() {
    const admin = await signInAdmin();
    const holder = await client.student('holder');
    const claimant = await client.student('claimant', '٠١٠ ١٢٣٤ ٥٦٧٨');
    await client.confirm(holder.cookie, await send(holder.cookie)).expect(200);
    const code = await send(claimant.cookie);
    const conflict = await client.confirm(claimant.cookie, code).expect(409);
    expect(conflict.text).toContain('الدعم');
    expect(conflict.text).not.toContain(holder.id);
    expect(conflict.text).not.toContain('holder@');
    return { admin, holder, claimant, code };
  }

  it('identifies only the blocked claimant and Verified Phone holder in Admin lookup', async () => {
    const { admin, holder, claimant } = await blockedClaim();
    const other = await client.student('other');
    const result = await client.searchAccounts(
      admin.cookie,
      '+20 (10) 1234-5678',
    );
    const account = (id: string) =>
      result.students.find((student) => student.id === id);
    expect(account(holder.id)).toMatchObject({
      phoneVerified: true,
      phoneConflict: null,
    });
    expect(account(other.id)).toMatchObject({
      phoneVerified: false,
      phoneConflict: null,
    });
    expect(account(claimant.id)).toMatchObject({
      phoneVerified: false,
      phoneConflict: {
        holderId: holder.id,
        holderEmail: 'holder@mo3afer.com',
        holderName: 'يوسف خالد',
      },
    });
  });

  async function review() {
    const fixture = await blockedClaim();
    const claim = await client.phoneClaim(
      fixture.admin.cookie,
      'claimant@mo3afer.com',
    );
    return { ...fixture, claim };
  }

  const resolve = (body: object) =>
    request(app.getHttpServer())
      .post('/admin/phone-conflicts/resolve')
      .send(body);

  it('records a reviewed correction and resumes the same Recharge Code only after a fresh OTP', async () => {
    const { admin, claimant, holder, code, claim } = await review();
    const batch = await request(app.getHttpServer())
      .post('/admin/recharge-code-batches')
      .set('Cookie', admin.cookie)
      .send({ valuePiasters: 1000, quantity: 1, expiresOn: '2027-01-31' })
      .expect(201);
    const rechargeCode = rechargeCodeBatchSchema.parse(batch.body).codes[0]
      .code;
    const redeem = () =>
      request(app.getHttpServer())
        .post('/student/recharge-codes/redeem')
        .set('Cookie', claimant.cookie)
        .send({
          code: rechargeCode,
        });
    await redeem().expect(403);
    const action = 'CORRECT_CLAIMANT';
    const decision = { ...claim, action, replacementPhone: '٠١١ ١٢٣٤ ٥٦٧٨' };
    await resolve(decision)
      .set('Cookie', admin.cookie)
      .expect('Cache-Control', /no-store/)
      .expect(201, {
        ...claim,
        action,
        adminId: admin.id,
        reviewedAt: clock.now().toISOString(),
        replacementPhone: '+201112345678',
      });
    await resolve(decision).set('Cookie', admin.cookie).expect(409);
    expect(await profile(holder.cookie)).toMatchObject({
      phone: claim.phone,
      phoneVerified: true,
    });
    expect(await profile(claimant.cookie)).toMatchObject({
      phone: '+201112345678',
      phoneVerified: false,
    });
    await client.confirm(claimant.cookie, code).expect(400);
    await redeem().expect(403);
    const fresh = await send(claimant.cookie);
    expect(whatsapp.sendCode.mock.calls.at(-1)?.[0]).toBe('+201112345678');
    await client.confirm(claimant.cookie, fresh).expect(200);
    const receipt = await redeem().expect(201);
    expect(receipt.body).toMatchObject({ balancePiasters: 1000 });
  });

  it('releases only the reviewed holder, invalidating every outstanding code for the number before concurrent fresh claims', async () => {
    const { admin, holder, claimant, claim } = await review();
    const sibling = await client.student('sibling');
    const stale = await send(sibling.cookie);
    const other = await client.student('unrelated', '01212345678');
    const unrelated = await send(other.cookie);
    const release = { ...claim, action: 'RELEASE' };
    const results = await Promise.all(
      [1, 2].map(() => resolve(release).set('Cookie', admin.cookie)),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    for (const { cookie } of [holder, claimant]) {
      expect(await profile(cookie)).toMatchObject({
        phone: claim.phone,
        phoneVerified: false,
      });
    }
    await client.confirm(sibling.cookie, stale).expect(400);
    await client.confirm(other.cookie, unrelated).expect(200);
    const first = await send(claimant.cookie);
    const second = await send(sibling.cookie);
    const race = await Promise.all([
      client.confirm(claimant.cookie, first),
      client.confirm(sibling.cookie, second),
    ]);
    expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
    await resolve(release).set('Cookie', admin.cookie).expect(409);
  });

  it('refuses unauthorized, incomplete and mismatched decisions without disturbing the claim', async () => {
    const { admin, holder, claimant, claim } = await review();
    const teacher = await client.signIn('teacher');
    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', teacher)
      .expect(200);
    const decision = { ...claim, action: 'RELEASE' };
    await resolve(decision).expect(401);
    for (const cookie of [teacher, holder.cookie, claimant.cookie]) {
      await resolve(decision).set('Cookie', cookie).expect(403);
    }
    await resolve(decision)
      .set('Cookie', admin.cookie)
      .set('Origin', 'https://untrusted.test')
      .expect(403);
    const submit = (body: object) => resolve(body).set('Cookie', admin.cookie);
    await submit(claim).expect(400);
    await submit({ ...decision, replacementPhone: '01112345678' }).expect(400);
    await submit({
      ...claim,
      action: 'CORRECT_HOLDER',
      replacementPhone: '01012345678',
    }).expect(400);
    await submit({ ...claim, action: 'CORRECT_CLAIMANT' }).expect(400);
    await submit({ ...decision, holderId: claimant.id }).expect(409);
    await submit({ ...decision, phone: '01112345678' }).expect(409);
    expect(
      await client.phoneClaim(admin.cookie, 'claimant@mo3afer.com'),
    ).toEqual(claim);
    expect((await profile(holder.cookie)).phoneVerified).toBe(true);
  });

  it('can correct a claimant when the original Student holder has since become an Admin', async () => {
    const { admin, claim, claimant } = await review();
    await promoteUserToAdmin(app.get(PrismaService), 'holder@mo3afer.com');
    await resolve({
      ...claim,
      action: 'CORRECT_CLAIMANT',
      replacementPhone: '01112345678',
    })
      .set('Cookie', admin.cookie)
      .expect(201);
    expect(await profile(claimant.cookie)).toMatchObject({
      phone: '+201112345678',
      phoneVerified: false,
    });
  });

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
