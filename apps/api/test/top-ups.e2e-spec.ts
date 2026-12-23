import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { studentWalletSchema, topUpSchema } from '@ma3afer/shared';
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

describe('Paymob Top-Ups (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const clock = new FakeClock();
  const whatsapp = { sendCode: jest.fn<Promise<void>, [string, string]>() };
  const topUpMethods = ['CARD', 'MOBILE_WALLET', 'KIOSK'];
  const card = { method: 'CARD', amountPiasters: 12550 };
  const paymob = jest.fn<Promise<Response>, Parameters<typeof fetch>>();
  const email = new FakeEmailClient();
  const originalEnv = process.env;

  beforeAll(async () => {
    process.env = {
      ...originalEnv,
      API_PUBLIC_URL: 'http://localhost:3000',
      WEB_BASE_URL: 'http://localhost:3001',
      PAYMOB_SECRET_KEY: 'sk_test_private',
      PAYMOB_PUBLIC_KEY: 'pk_test_public',
      PAYMOB_HMAC_SECRET: 'sandbox-secret',
      PAYMOB_CARD_INTEGRATION_ID: '71',
      PAYMOB_MOBILE_WALLET_INTEGRATION_ID: '72',
      PAYMOB_KIOSK_INTEGRATION_ID: '73',
    };
    jest.spyOn(global, 'fetch').mockImplementation(paymob);
    app = await createTestApp({
      googleOAuthClient: google,
      clock,
      whatsapp,
      email,
    });
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    await resetTestDatabase(app.get(PrismaService));
    email.reset();
    paymob.mockReset().mockImplementation(() =>
      Promise.resolve(
        Response.json(
          {
            intention_order_id: 9000 + paymob.mock.calls.length,
            client_secret: 'csk_test_checkout',
          },
          { status: 201 },
        ),
      ),
    );
    whatsapp.sendCode.mockClear().mockResolvedValue(undefined);
  });
  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
    process.env = originalEnv;
  });

  const start = (cookie: string, body: object = card) =>
    request(app.getHttpServer())
      .post('/student/top-ups')
      .set('Cookie', cookie)
      .send(body);

  it('requires an onboarded Student with a Verified Phone, trusted origin, whole positive piasters and supported method', async () => {
    await start('').expect(401);
    await start(await client.signIn('incomplete')).expect(403);
    const { cookie } = await client.student('owner');
    expect((await start(cookie).expect(403)).body).toMatchObject({
      code: 'VERIFIED_PHONE_REQUIRED',
    });
    await start(cookie).set('Origin', 'https://untrusted.test').expect(403);
    for (const amountPiasters of [0, -1, 0.5, '100', 2147483648]) {
      await start(cookie, { ...card, amountPiasters }).expect(400);
    }
    await start(cookie, { ...card, method: 'CASH' }).expect(400);
    await start(cookie, { ...card, currency: 'USD' }).expect(400);
    expect(paymob).not.toHaveBeenCalled();
    await client
      .wallet(cookie)
      .expect(200, { topUpMethods, balancePiasters: 0, activity: [] });
  });

  async function verifiedStudent(name = 'owner', phone?: string) {
    const student = await client.student(name, phone);
    await client.requestCode(student.cookie).expect(200);
    await client
      .confirm(student.cookie, whatsapp.sendCode.mock.calls.at(-1)![1])
      .expect(200);
    return student;
  }

  it.each([
    ['CARD', 71],
    ['MOBILE_WALLET', 72],
    ['KIOSK', 73],
  ] as const)(
    'opens a sandbox %s checkout only for its owner, without posting funds',
    async (method, integration) => {
      const { cookie } = await verifiedStudent();
      const other = await client.student('other', '01111111111');
      const input = { amountPiasters: 1, method };
      const response = await start(cookie, input)
        .expect('Cache-Control', 'no-store')
        .expect(201);
      expect(response.body).toMatchObject({
        ...input,
        status: 'PENDING',
        checkoutUrl:
          'https://accept.paymob.com/unifiedcheckout/?publicKey=pk_test_public&clientSecret=csk_test_checkout',
      });
      const [url, init] = paymob.mock.calls[0];
      expect(url).toBe('https://accept.paymob.com/v1/intention/');
      if (typeof init?.body !== 'string')
        throw new Error('Expected JSON request');
      expect(JSON.parse(init.body)).toMatchObject({
        amount: 1,
        currency: 'EGP',
        payment_methods: [integration],
        special_reference: (response.body as { id: string }).id,
        billing_data: {
          phone_number: '+201012345678',
          email: 'owner@mo3afer.com',
        },
        notification_url: 'http://localhost:3000/webhooks/paymob',
      });
      await client.wallet(cookie).expect(200, {
        topUpMethods,
        balancePiasters: 0,
        activity: [],
        topUps: [response.body],
      });
      await client
        .wallet(other.cookie)
        .expect(200, { topUpMethods, balancePiasters: 0, activity: [] });
    },
  );

  const event = {
    amount_cents: 12550,
    created_at: '2026-12-08T10:00:10.123456',
    currency: 'EGP',
    error_occured: false,
    has_parent_transaction: false,
    id: 3001,
    integration_id: 71,
    is_3d_secure: true,
    is_auth: false,
    is_capture: false,
    is_refunded: false,
    is_standalone_payment: true,
    is_voided: false,
    order: { id: 9001 },
    owner: 101,
    pending: false,
    source_data: { pan: '2346', sub_type: 'MasterCard', type: 'card' },
    success: true,
  };

  // Sign the fixture in Paymob's documented field order, independently of the API.
  function signature(obj: typeof event) {
    const data = Object.values({
      ...obj,
      order: obj.order.id,
      source_data: [
        obj.source_data.pan,
        obj.source_data.sub_type,
        obj.source_data.type,
      ].join(''),
    }).join('');
    return createHmac('sha512', 'sandbox-secret').update(data).digest('hex');
  }

  function notify(obj = event, hmac = signature(obj)) {
    return request(app.getHttpServer())
      .post('/webhooks/paymob')
      .query({ hmac })
      .send({ type: 'TRANSACTION', obj });
  }

  const reconcile = () =>
    app
      .get(PrismaService)
      .$queryRawUnsafe<unknown[]>(
        readFileSync(join(__dirname, '../prisma/reconcile-ledger.sql'), 'utf8'),
      );

  it('hides checkout after release but settles a previously authorized payment once to the original Wallet', async () => {
    const admin = await client.signIn('admin');
    await promoteUserToAdmin(app.get(PrismaService), 'admin@mo3afer.com');
    const owner = await verifiedStudent();
    await start(owner.cookie).expect(201);
    const claimant = await client.releasePhone(
      admin,
      () => whatsapp.sendCode.mock.calls.at(-1)![1],
    );
    await start(owner.cookie).expect(403);
    const pending = await client.wallet(owner.cookie).expect(200);
    expect(pending.text).not.toContain('checkoutUrl');
    await notify().expect(200);
    await notify().expect(200);
    expect((await client.wallet(owner.cookie).expect(200)).body).toMatchObject({
      balancePiasters: 12550,
      topUps: [{ status: 'PAID' }],
    });
    expect(
      (await client.wallet(claimant.cookie).expect(200)).body,
    ).toMatchObject({ balancePiasters: 0 });
  });

  it('settles concurrent successful callbacks exactly once and reconciles the receipt to Paymob Clearing', async () => {
    const { cookie, id } = await verifiedStudent();
    const pending = topUpSchema.parse((await start(cookie).expect(201)).body);
    const obj = {
      ...event,
      order: { id: 9001, merchant_order_id: pending.id },
    };
    await Promise.all(Array.from({ length: 5 }, () => notify(obj).expect(200)));
    await notify(obj).expect(200);
    const wallet = studentWalletSchema.parse(
      (await client.wallet(cookie).expect(200)).body,
    );
    expect(wallet.balancePiasters).toBe(12550);
    expect(wallet.activity).toHaveLength(1);
    const { transactionId } = wallet.activity[0];
    expect(wallet.topUps).toEqual([
      { ...pending, checkoutUrl: undefined, status: 'PAID', transactionId },
    ]);
    const inbox = await client
      .notifications(cookie)
      .expect('Cache-Control', 'no-store')
      .expect(200);
    const stringField: unknown = expect.any(String);
    expect(inbox.body).toEqual([
      {
        id: stringField,
        createdAt: stringField,
        messageAr: 'تم شحن محفظتك بمبلغ 125.50 ج.م.',
        href: '/student#wallet-activity',
        linkLabelAr: 'عرض سجل المحفظة',
      },
    ]);
    await client
      .notifications(await client.signIn('owner'))
      .expect(200, inbox.body);
    const other = await client.student('other', '01111111111');
    await client
      .notifications(other.cookie)
      .query({ userId: id })
      .expect(200, []);
    await client
      .notifications(cookie)
      .query({ expectedUserId: other.id })
      .expect(409);
    await client.notifications('').expect(401);
    const report = await reconcile();
    expect(report).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          scope: 'account',
          kind: 'STUDENT_WALLET',
          user_id: id,
          net_piasters: 12550n,
        }),
        expect.objectContaining({
          scope: 'account',
          kind: 'PAYMOB_CLEARING',
          user_id: null,
          net_piasters: -12550n,
        }),
        expect.objectContaining({
          scope: 'transaction',
          transaction_id: transactionId,
          valid: true,
        }),
        expect.objectContaining({
          scope: 'total',
          net_piasters: 0n,
          valid: true,
        }),
      ]),
    );
  });

  it('retries only the failed email using the verified Google identity and a stable delivery key', async () => {
    const { cookie, id } = await verifiedStudent();
    await start(cookie).expect(201);
    await notify().expect(200);
    await app.get(PrismaService).user.update({
      where: { id },
      data: { email: 'unverified@example.test' },
    });
    const job = app.get(NotificationEmails);
    const now = new Date();
    email.send.mockRejectedValueOnce(new Error('offline'));
    await expect(job.run(now)).rejects.toThrow();
    const inbox = await client.notifications(cookie).expect(200);
    expect(inbox.body).toHaveLength(1);
    expect((await client.wallet(cookie).expect(200)).body).toMatchObject({
      balancePiasters: 12550,
    });
    await notify().expect(200);
    const retry = new Date(now.getTime() + 120000);
    await Promise.all([job.run(retry), job.run(retry)]);
    await job.run(new Date(retry.getTime() + 60000));
    const message = {
      to: 'owner@mo3afer.com',
      idempotencyKey: (inbox.body as { id: string }[])[0].id,
      text: 'تم شحن محفظتك بمبلغ 125.50 ج.م.\n\nعرض سجل المحفظة\nhttp://localhost:3001/student#wallet-activity',
    };
    expect(email.send.mock.calls).toEqual([[message], [message]]);
    await client.notifications(cookie).expect(200, inbox.body);
    expect((await client.wallet(cookie).expect(200)).body).toMatchObject({
      balancePiasters: 12550,
      activity: [{ amountPiasters: 12550 }],
    });
  });

  it('waits for an accepted email and retries only after a confirmed provider failure', async () => {
    const { cookie } = await verifiedStudent();
    await start(cookie).expect(201);
    await notify().expect(200);
    const job = app.get(NotificationEmails);
    const now = Date.now();
    email.send
      .mockResolvedValueOnce('first-id')
      .mockResolvedValueOnce('second-id');
    email.status
      .mockResolvedValueOnce('pending')
      .mockResolvedValueOnce('failed');
    const run = (minutes: number) => job.run(new Date(now + minutes * 60000));
    await run(0);
    await run(2);
    expect(email.send).toHaveBeenCalledTimes(1);
    // A status lookup is safe even after the send key has expired.
    await run(24 * 60 + 4);
    await run(24 * 60 + 6);
    await run(24 * 60 + 8);
    expect(email.status.mock.calls).toEqual([
      ['first-id'],
      ['first-id'],
      ['second-id'],
    ]);
    expect(email.send).toHaveBeenCalledTimes(2);
    const [[first], [retry]] = email.send.mock.calls;
    expect(retry.idempotencyKey).not.toBe(first.idempotencyKey);
    expect(retry.text).toBe(first.text);
    expect((await client.notifications(cookie).expect(200)).body).toHaveLength(
      1,
    );
    expect((await client.wallet(cookie).expect(200)).body).toMatchObject({
      balancePiasters: 12550,
    });
  });

  it('does not resend an accepted email after losing its acknowledgement beyond the provider deduplication window', async () => {
    const { cookie } = await verifiedStudent();
    await start(cookie).expect(201);
    await notify().expect(200);
    const prisma = app.get(PrismaService);
    const job = app.get(NotificationEmails);
    const now = new Date();
    await prisma.$executeRaw`
      CREATE TRIGGER fail_email_ack BEFORE UPDATE ON notifications
      FOR EACH ROW WHEN (NEW.email_provider_id IS NOT NULL)
      EXECUTE FUNCTION reject_ledger_mutation()
    `;
    try {
      await expect(job.run(now)).rejects.toThrow();
    } finally {
      await prisma.$executeRaw`DROP TRIGGER fail_email_ack ON notifications`;
    }
    await job.run(new Date(now.getTime() + 25 * 3600000));
    expect(email.send).toHaveBeenCalledTimes(1);
    expect((await client.notifications(cookie).expect(200)).body).toHaveLength(
      1,
    );
  });

  it('keeps the inbox confirmation without falling back to the account email if Google email is absent', async () => {
    const { cookie, id } = await verifiedStudent();
    await start(cookie).expect(201);
    await notify().expect(200);
    await app.get(PrismaService).authIdentity.updateMany({
      where: { userId: id },
      data: { email: null },
    });
    await app.get(NotificationEmails).run(new Date());
    expect(email.send).not.toHaveBeenCalled();
    expect((await client.notifications(cookie).expect(200)).body).toHaveLength(
      1,
    );
  });

  it('ignores browser returns, pending events and non-sale events and rejects invalid or mismatched callbacks', async () => {
    const { cookie } = await verifiedStudent();
    const pending = topUpSchema.parse((await start(cookie).expect(201)).body);
    await client
      .wallet(cookie)
      .query({ success: true, id: event.id, hmac: signature(event) })
      .expect(200);
    await request(app.getHttpServer())
      .get('/webhooks/paymob')
      .query({ success: true })
      .expect(404);
    await notify(event, '00').expect(401);
    await notify({ ...event, id: 999 }, signature(event)).expect(401);
    await notify(
      { ...event, success: 'true' as unknown as boolean },
      signature(event),
    ).expect(400);
    await notify({ ...event, amount_cents: 12551 }).expect(400);
    await notify({ ...event, currency: 'USD' }).expect(400);
    await notify({ ...event, integration_id: 72 }).expect(400);
    await notify({ ...event, order: { id: 9999 } }).expect(400);
    const wrongReference = {
      ...event,
      order: { id: 9001, merchant_order_id: 'another' },
    };
    await notify(wrongReference, signature(event)).expect(400);
    await notify({ ...event, pending: true, success: false }).expect(200);
    await notify({ ...event, is_auth: true }).expect(200);
    await notify({ ...event, is_capture: true }).expect(200);
    await notify({ ...event, is_refunded: true }).expect(200);
    await notify({ ...event, is_voided: true }).expect(200);
    await email.expectNoConfirmation(app, cookie);
    await client.wallet(cookie).expect(200, {
      topUpMethods,
      balancePiasters: 0,
      activity: [],
      topUps: [pending],
    });
  });

  it('keeps failed and expired Top-Ups terminal, even if a success arrives before the next Wallet read', async () => {
    const { cookie } = await verifiedStudent();
    const first = topUpSchema.parse((await start(cookie).expect(201)).body);
    await notify({ ...event, success: false, error_occured: true }).expect(200);
    await notify(event).expect(200);
    clock.advanceMs(1);
    const second = topUpSchema.parse((await start(cookie).expect(201)).body);
    clock.advanceMs(1);
    await start(cookie).expect(201);
    clock.advanceMs(3600000);
    await notify({ ...event, id: 3002, order: { id: 9002 } }).expect(200);
    const session = await client.signIn('owner');
    const wallet = studentWalletSchema.parse(
      (await client.wallet(session).expect(200)).body,
    );
    expect(wallet).toMatchObject({
      topUpMethods,
      balancePiasters: 0,
      activity: [],
      topUps: [
        { status: 'EXPIRED' },
        { id: second.id, status: 'EXPIRED' },
        { id: first.id, status: 'FAILED' },
      ],
    });
    await email.expectNoConfirmation(app, session);
    for (const topUp of wallet.topUps!) {
      expect(topUp.checkoutUrl).toBeUndefined();
      expect(topUp.transactionId).toBeUndefined();
    }
  });

  it('rolls back the losing ledger posting when two students receive the same Paymob transaction ID', async () => {
    const a = await verifiedStudent();
    const b = await verifiedStudent('other', '01111111111');
    await start(a.cookie, { ...card, method: 'MOBILE_WALLET' }).expect(201);
    await start(b.cookie, { ...card, method: 'KIOSK' }).expect(201);
    const walletEvent = { ...event, integration_id: 72 };
    const kioskEvent = { ...event, order: { id: 9002 }, integration_id: 73 };
    const responses = await Promise.all([
      notify(walletEvent),
      notify(kioskEvent),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    for (const [index, student] of [a, b].entries()) {
      const won = responses[index].status === 200;
      const wallet = studentWalletSchema.parse(
        (await client.wallet(student.cookie).expect(200)).body,
      );
      expect(wallet.balancePiasters).toBe(won ? 12550 : 0);
      expect(wallet.activity).toHaveLength(won ? 1 : 0);
      expect(wallet.topUps?.[0].status).toBe(won ? 'PAID' : 'PENDING');
      if (!won)
        await notify({ ...[walletEvent, kioskEvent][index], id: 3002 }).expect(
          200,
        );
    }
  });

  it('fails closed on live credentials, provider failure or a checkout for the wrong reference', async () => {
    const { cookie } = await verifiedStudent();
    const key = process.env.PAYMOB_SECRET_KEY;
    try {
      process.env.PAYMOB_SECRET_KEY = 'sk_live_private';
      await start(cookie).expect(503);
      expect(paymob).not.toHaveBeenCalled();
    } finally {
      process.env.PAYMOB_SECRET_KEY = key;
    }
    paymob.mockRejectedValueOnce(new Error('private details'));
    expect((await start(cookie).expect(503)).text).not.toContain(
      'private details',
    );
    paymob.mockResolvedValueOnce(
      Response.json({
        intention_order_id: 9001,
        client_secret: 'csk_test_checkout',
        special_reference: 'wrong',
      }),
    );
    await start(cookie).expect(503);
    await client
      .wallet(cookie)
      .expect(200, { topUpMethods, balancePiasters: 0, activity: [] });
  });

  it.each([true, false])(
    'settles one successful wallet retry alongside a distinct failed attempt (failure first: %s)',
    async (failureFirst) => {
      const { cookie } = await verifiedStudent();
      await start(cookie, { ...card, method: 'MOBILE_WALLET' }).expect(201);
      const paid = {
        ...event,
        integration_id: 72,
        is_3d_secure: false,
        source_data: {
          type: 'wallet',
          pan: '01012345678',
          sub_type: 'VodafoneCash',
        },
      };
      const declined = { ...paid, id: 3002, success: false };
      if (failureFirst) {
        await notify(declined).expect(200);
        await notify({ ...declined, success: true }).expect(200);
        expect((await client.wallet(cookie)).body).toMatchObject({
          balancePiasters: 0,
          topUps: [{ status: 'FAILED' }],
        });
      }
      await notify(paid).expect(200);
      await notify(declined).expect(200);
      await notify(paid).expect(200);
      const wallet = studentWalletSchema.parse(
        (await client.wallet(cookie)).body,
      );
      expect(wallet.balancePiasters).toBe(12550);
      expect(wallet.activity).toHaveLength(1);
      expect(wallet.topUps).toMatchObject([
        { status: 'PAID', transactionId: wallet.activity[0].transactionId },
      ]);
    },
  );

  it('advertises only configured sandbox integrations and accepts Egyptian test keys', async () => {
    const { cookie } = await verifiedStudent();
    const previous = process.env;
    try {
      process.env = {
        ...previous,
        PAYMOB_SECRET_KEY: 'egy_sk_test_private',
        PAYMOB_PUBLIC_KEY: 'egy_pk_test_public',
        PAYMOB_KIOSK_INTEGRATION_ID: '',
      };
      expect((await client.wallet(cookie).expect(200)).body).toMatchObject({
        topUpMethods: ['CARD', 'MOBILE_WALLET'],
      });
      await start(cookie, { ...card, method: 'KIOSK' }).expect(503);
      await start(cookie).expect(201);
    } finally {
      process.env = previous;
    }
  });

  it('waits for kiosk settlement after reference generation and reconciles the later receipt', async () => {
    const { cookie } = await verifiedStudent();
    const pending = topUpSchema.parse(
      (await start(cookie, { ...card, method: 'KIOSK' }).expect(201)).body,
    );
    const kiosk = {
      ...event,
      integration_id: 73,
      is_3d_secure: false,
      source_data: { pan: '', sub_type: 'AMAN', type: 'kiosk' },
    };
    await notify({ ...kiosk, success: false, pending: true }).expect(200);
    await client.wallet(cookie).expect(200, {
      topUpMethods,
      balancePiasters: 0,
      activity: [],
      topUps: [pending],
    });
    clock.advanceMs(48 * 3600000);
    await notify(kiosk).expect(200);
    const session = await client.signIn('owner');
    const wallet = studentWalletSchema.parse(
      (await client.wallet(session).expect(200)).body,
    );
    expect(wallet.balancePiasters).toBe(12550);
    const { transactionId } = wallet.activity[0];
    expect(wallet.topUps).toMatchObject([
      { id: pending.id, method: 'KIOSK', status: 'PAID', transactionId },
    ]);
    expect(await reconcile()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          scope: 'transaction',
          transaction_id: transactionId,
          valid: true,
        }),
        expect.objectContaining({
          scope: 'total',
          net_piasters: 0n,
          valid: true,
        }),
      ]),
    );
  });

  it('rolls back the payment, transaction claim and credit together on a deferred ledger failure', async () => {
    const { cookie } = await verifiedStudent();
    const pending = topUpSchema.parse((await start(cookie).expect(201)).body);
    const prisma = app.get(PrismaService);
    await prisma.$executeRaw`
      CREATE CONSTRAINT TRIGGER fail_paymob_credit AFTER INSERT ON ledger_entries
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation()
    `;
    try {
      await notify().expect(500);
    } finally {
      await prisma.$executeRaw`DROP TRIGGER fail_paymob_credit ON ledger_entries`;
    }
    await email.expectNoConfirmation(app, cookie);
    await client.wallet(cookie).expect(200, {
      topUpMethods,
      balancePiasters: 0,
      activity: [],
      topUps: [pending],
    });
    await notify().expect(200);
    expect((await client.wallet(cookie)).body).toMatchObject({
      balancePiasters: 12550,
      topUps: [{ status: 'PAID' }],
    });
  });
});
