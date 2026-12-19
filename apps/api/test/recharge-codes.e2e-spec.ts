import { execFileSync } from 'node:child_process';
import { rechargeCodeBatchSchema } from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

const path = '/admin/recharge-code-batches';
const input = { valuePiasters: 12550, quantity: 3, expiresOn: '2027-01-31' };

describe('Admin Recharge Code batches (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  let admin: string;
  const google = new FakeGoogleOAuthClient();
  const start = new Date('2026-12-18T21:59:59Z');
  const clock = new FakeClock(start);
  const http = () => request(app.getHttpServer());
  const issue = (body: object = input) =>
    http().post(path).set('Cookie', admin).send(body);

  beforeAll(async () => {
    app = await createTestApp({ googleOAuthClient: google, clock });
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    clock.advanceMs(start.getTime() - clock.now().getTime());
    await resetTestDatabase(prisma);
    admin = await client.signIn('admin');
    await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
  });
  afterAll(async () => {
    await app.close();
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
    // Fixture for a previous redemption. Student redemption is a separate workflow.
    await prisma.rechargeCode.update({
      where: { code: batch.codes[0].code },
      data: { redeemedAt: clock.now() },
    });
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
    const teacher = await client.signIn('teacher');
    const onboarding = await http()
      .post('/onboarding/teacher')
      .set('Cookie', teacher)
      .expect(200);
    const teacherId = (onboarding.body as { user: { id: string } }).user.id;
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
