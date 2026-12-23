import type { INestApplication } from '@nestjs/common';
import {
  DEVICE_ERROR_CODES,
  DEVICE_SELF_REMOVAL_COOLDOWN_MS,
  deviceLimitBlockedResponseSchema,
  deviceListResponseSchema,
  selfRemoveDeviceResponseSchema,
  studentDeviceSearchResultSchema,
} from '@ma3afer/shared';
import request from 'supertest';
import type { App } from 'supertest/types';
import { promoteUserToAdmin } from '../src/auth/promote-admin';
import { GRADE_IDS, TRACK_IDS } from '../src/catalog/academic-catalog.seed';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  FakeClock,
  FakeGoogleOAuthClient,
  completeGoogleSignInFlow,
  extractCookiePair,
  getSetCookieHeaders,
  startAndCallbackGoogleSignIn,
} from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import {
  studentClient,
  listRegisteredDevices,
  resetStudentDevices,
} from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

const DEVICE_1 = '11111111-1111-4111-8111-111111111111';
const DEVICE_2 = '22222222-2222-4222-8222-222222222222';
const DEVICE_3 = '33333333-3333-4333-8333-333333333333';
const DEVICE_4 = '44444444-4444-4444-8444-444444444444';

const CHROME_WIN_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SAFARI_IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const FIREFOX_LINUX_UA =
  'Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0';

describe('Registered Device Limit & 30-Day Self-Removal (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let fakeClock: FakeClock;
  let fakeGoogle: FakeGoogleOAuthClient;

  const studentProfile = {
    providerId: 'google-sub-devices-student',
    email: 'devices.student@mo3afer.com',
    emailVerified: true,
    displayName: 'عمر طارق',
    avatarUrl: null,
  };

  async function onboardStudent(accessToken: string): Promise<void> {
    await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', [`ma3afer_access=${accessToken}`])
      .send({
        fullNameAr: 'عمر طارق حسن',
        phone: '01012345678',
        parentPhone: '01198765432',
        gradeId: GRADE_IDS.SECONDARY_3,
        trackId: TRACK_IDS.BACCALAUREATE_MEDICINE_LIFE_SCIENCES,
        governorate: 'GIZA',
      })
      .expect(201);
  }

  beforeAll(async () => {
    fakeClock = new FakeClock();
    fakeGoogle = new FakeGoogleOAuthClient();
    app = await createTestApp({
      clock: fakeClock,
      googleOAuthClient: fakeGoogle,
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    fakeGoogle.profilesByCode.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const search = (query: string) =>
    http().post('/admin/student-devices/search').send({ query });

  async function signInAdmin() {
    const cookie = await studentClient(app, fakeGoogle).signIn('admin');
    const { user } = await promoteUserToAdmin(prisma, 'admin@mo3afer.com');
    return { cookie, id: user.id };
  }

  it('finds Students by name, email and normalized mobile with only account and active device details', async () => {
    const admin = await signInAdmin();
    const client = studentClient(app, fakeGoogle);
    const first = await client.student('first');
    const second = await client.student('second', '01112345678');
    const [{ id, label, lastActiveAt }] = (await listDevices(first.cookie))
      .devices;
    const account = {
      id: first.id,
      name: 'يوسف خالد',
      email: 'first@mo3afer.com',
      phone: '+201012345678',
      phoneVerified: false,
      phoneConflict: null,
      devices: [{ id, label, lastActiveAt, registrationVersion: 1 }],
    };
    const matches = await search('خالد')
      .set('Cookie', admin.cookie)
      .expect('Cache-Control', /no-store/)
      .expect(200);
    expect(matches.body).toEqual({
      students: [
        account,
        expect.objectContaining({ id: second.id, email: 'second@mo3afer.com' }),
      ],
      hasMore: false,
    });
    await client.student('anotherfirst', '01212345678');
    for (const query of [
      ' FIRST@MO3AFER.COM ',
      '٠١٠ ١٢٣٤-٥٦٧٨',
      '+201012345678',
    ]) {
      await search(query)
        .set('Cookie', admin.cookie)
        .expect(200, { students: [account], hasMore: false });
    }
    await search('   ').set('Cookie', admin.cookie).expect(400);
    await search('%')
      .set('Cookie', admin.cookie)
      .expect(200, { students: [], hasMore: false });
  });

  const reset = (studentId: string, deviceIds: string[]) =>
    resetStudentDevices(app, studentId, deviceIds);

  const signIn = (deviceId: string, userAgent = CHROME_WIN_UA) =>
    completeGoogleSignInFlow(
      app,
      fakeGoogle,
      deviceId,
      studentProfile,
      '/student',
      { deviceId, userAgent },
    );

  const listDevices = (cookie: string) => listRegisteredDevices(app, cookie);

  it('frees a blocked slot during cooldown, revoking every session on just the selected device', async () => {
    const admin = await signInAdmin();
    const first = await signIn(DEVICE_1);
    await onboardStudent(first.accessCookie.value);
    const kept = await signIn(DEVICE_2, SAFARI_IPHONE_UA);
    const cookie = 'ma3afer_access=' + kept.accessCookie.value;
    const firstDevice = (await listDevices(cookie)).devices.find(
      (d) => !d.isCurrent,
    )!;
    await http()
      .delete('/devices/' + firstDevice.id)
      .set('Cookie', cookie)
      .expect(200);
    const before = await listDevices(cookie);
    fakeClock.advanceMs(60_000);
    const old = await signIn(DEVICE_3);
    const recent = await signIn(DEVICE_3);
    const blocked = await startAndCallbackGoogleSignIn(
      app,
      fakeGoogle,
      'blocked',
      studentProfile,
      { deviceId: DEVICE_4 },
    );
    expect(blocked.callbackRes.status).toBe(403);
    expect(blocked.callbackRes.body).toMatchObject({
      code: DEVICE_ERROR_CODES.DEVICE_LIMIT_REACHED,
      canSelfRemove: false,
    });

    const result = await search(studentProfile.email)
      .set('Cookie', admin.cookie)
      .expect(200);
    const [student] = studentDeviceSearchResultSchema.parse(
      result.body,
    ).students;
    expect(student.devices).toHaveLength(2);
    const target = student.devices.find((d) => d.label === 'Chrome · Windows')!;
    const response = await reset(student.id, [target.id])
      .set('Cookie', admin.cookie)
      .expect(200);
    expect(response.body).toEqual({
      ...student,
      devices: student.devices.filter((d) => d.id !== target.id),
    });
    for (const login of [old, recent]) {
      await http()
        .get('/auth/me')
        .set('Cookie', 'ma3afer_access=' + login.accessCookie.value)
        .expect(401);
      await http()
        .post('/auth/refresh')
        .set('Cookie', 'ma3afer_refresh=' + login.refreshCookie.value)
        .expect(401);
    }
    await signIn(DEVICE_4, FIREFOX_LINUX_UA);
    const after = await listDevices(cookie);
    expect(after).toMatchObject({
      canSelfRemove: false,
      lastSelfRemovedAt: before.lastSelfRemovedAt,
      nextSelfRemovalAvailableAt: before.nextSelfRemovalAvailableAt,
    });
    expect(after.devices).toHaveLength(2);
    await http()
      .delete('/devices/' + before.devices[0].id)
      .set('Cookie', cookie)
      .expect(403);
  });

  it('allows only an Admin to look up or reset a Student and rejects untrusted origins', async () => {
    const admin = await signInAdmin();
    const client = studentClient(app, fakeGoogle);
    const student = await client.student('student');
    const teacher = await client.signIn('teacher');
    await http().post('/onboarding/teacher').set('Cookie', teacher).expect(200);
    const [device] = (await listDevices(student.cookie)).devices;
    for (const attempt of [
      () => search('يوسف'),
      () => reset(student.id, [device.id]),
    ]) {
      await attempt().expect(401);
      for (const cookie of [student.cookie, teacher]) {
        await attempt().set('Cookie', cookie).expect(403);
      }
      await attempt()
        .set('Cookie', admin.cookie)
        .set('Origin', 'https://untrusted.example')
        .expect(403);
    }
    const [adminDevice] = (await listDevices(admin.cookie)).devices;
    await reset(admin.id, [adminDevice.id])
      .set('Cookie', admin.cookie)
      .expect(404);
    await search('teacher@mo3afer.com')
      .set('Cookie', admin.cookie)
      .expect(200, { students: [], hasMore: false });
  });

  it('rolls back mixed selections and rejects stale, empty or duplicate device IDs', async () => {
    const admin = await signInAdmin();
    const client = studentClient(app, fakeGoogle);
    const student = await client.student('student');
    const other = await client.student('other', '01123456789');
    const [own] = (await listDevices(student.cookie)).devices;
    const [foreign] = (await listDevices(other.cookie)).devices;
    for (const ids of [[], [own.id, own.id]]) {
      await reset(student.id, ids).set('Cookie', admin.cookie).expect(400);
    }
    await reset(student.id, [own.id, foreign.id])
      .set('Cookie', admin.cookie)
      .expect(404);
    expect((await listDevices(student.cookie)).devices).toEqual([own]);
    expect((await listDevices(other.cookie)).devices).toEqual([foreign]);
    await reset(student.id, [own.id]).set('Cookie', admin.cookie).expect(200);
    await reset(student.id, [own.id]).set('Cookie', admin.cookie).expect(404);
  });

  it('admits only one concurrent replacement and can revoke both active devices together', async () => {
    const admin = await signInAdmin();
    const student = await studentClient(app, fakeGoogle).student('student');
    await studentClient(app, fakeGoogle).signIn('student');
    const [target] = (await listDevices(student.cookie)).devices.filter(
      (d) => !d.isCurrent,
    );
    await reset(student.id, [target.id])
      .set('Cookie', admin.cookie)
      .expect(200);
    const attempts = await Promise.all(
      [DEVICE_3, DEVICE_4].map((deviceId) =>
        startAndCallbackGoogleSignIn(
          app,
          fakeGoogle,
          deviceId,
          {
            ...studentProfile,
            providerId: 'student',
            email: 'student@mo3afer.com',
          },
          { deviceId },
        ),
      ),
    );
    expect(attempts.map((a) => a.callbackRes.status).sort()).toEqual([
      302, 403,
    ]);
    const { devices } = await listDevices(student.cookie);
    expect(devices).toHaveLength(2);
    const removed = await reset(
      student.id,
      devices.map((d) => d.id),
    )
      .set('Cookie', admin.cookie)
      .expect(200);
    expect(removed.body).toMatchObject({ devices: [] });
    await http().get('/auth/me').set('Cookie', student.cookie).expect(401);
  });

  it('registers up to 2 devices, reuses an already-registered device across logins/logouts, and blocks a 3rd device', async () => {
    const login1 = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'd1-login-1',
      studentProfile,
      '/student',
      { deviceId: DEVICE_1, userAgent: CHROME_WIN_UA },
    );
    await onboardStudent(login1.accessCookie.value);

    // Re-login on Device 1 after logout reuses the same Registered Device without taking slot 2
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', [
        `ma3afer_access=${login1.accessCookie.value}`,
        `ma3afer_refresh=${login1.refreshCookie.value}`,
      ])
      .expect(200);

    fakeClock.advanceMs(60_000);
    const login1Again = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'd1-login-2',
      studentProfile,
      '/student',
      { deviceId: DEVICE_1, userAgent: CHROME_WIN_UA },
    );

    expect(await prisma.device.count()).toBe(1);

    // Sign in on Device 2
    fakeClock.advanceMs(60_000);
    const login2 = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'd2-login-1',
      studentProfile,
      '/student',
      { deviceId: DEVICE_2, userAgent: SAFARI_IPHONE_UA },
    );

    const listRes = await request(app.getHttpServer())
      .get('/devices')
      .set('Cookie', [`ma3afer_access=${login2.accessCookie.value}`])
      .expect(200);

    const parsedList = deviceListResponseSchema.parse(listRes.body);
    expect(parsedList.exempt).toBe(false);
    expect(parsedList.maxDevices).toBe(2);
    expect(parsedList.canSelfRemove).toBe(true);
    expect(parsedList.devices).toHaveLength(2);
    expect(parsedList.devices.find((d) => d.isCurrent)?.label).toBe(
      'Safari · iPhone',
    );
    expect(parsedList.devices.some((d) => d.label === 'Chrome · Windows')).toBe(
      true,
    );

    // 3rd distinct device (API JSON client) -> 403 structured error, NO session cookies
    const sessionsBeforeBlocked = await prisma.refreshSession.count();
    const blockedJson = await startAndCallbackGoogleSignIn(
      app,
      fakeGoogle,
      'd3-blocked-json',
      studentProfile,
      { deviceId: DEVICE_3, userAgent: FIREFOX_LINUX_UA },
    );

    expect(blockedJson.callbackRes.status).toBe(403);
    const blockedPayload = deviceLimitBlockedResponseSchema.parse(
      blockedJson.callbackRes.body,
    );
    expect(blockedPayload.code).toBe(DEVICE_ERROR_CODES.DEVICE_LIMIT_REACHED);
    expect(blockedPayload.activeDevices).toHaveLength(2);
    expect(blockedPayload.canSelfRemove).toBe(true);
    expect(blockedPayload.canSignInNow).toBe(false);
    expect(
      blockedJson.setCookies.some((c) => c.startsWith('ma3afer_access=')),
    ).toBe(true); // clearCookie sets empty expired value
    expect(
      blockedJson.setCookies.find((c) => c.startsWith('ma3afer_access=')),
    ).toMatch(/^ma3afer_access=;/);
    expect(
      blockedJson.setCookies.find((c) => c.startsWith('ma3afer_refresh=')),
    ).toMatch(/^ma3afer_refresh=;/);
    expect(await prisma.refreshSession.count()).toBe(sessionsBeforeBlocked);

    // 3rd distinct device (HTML browser navigation) -> redirects to /devices/blocked with challenge cookie
    const blockedHtml = await startAndCallbackGoogleSignIn(
      app,
      fakeGoogle,
      'd3-blocked-html',
      studentProfile,
      { deviceId: DEVICE_3, userAgent: FIREFOX_LINUX_UA, acceptHtml: true },
    );
    expect(blockedHtml.callbackRes.status).toBe(302);
    expect(blockedHtml.callbackRes.headers.location).toBe(
      'http://localhost:3001/devices/blocked',
    );
    const challengeCookie = extractCookiePair(
      blockedHtml.setCookies,
      'ma3afer_device_challenge',
    );

    // Challenge cookie cannot authenticate protected routes
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${challengeCookie.value}`])
      .expect(401);

    // GET /auth/device-limit returns the 2 active Registered Devices
    const statusRes = await request(app.getHttpServer())
      .get('/auth/device-limit')
      .set('Cookie', [`ma3afer_device_challenge=${challengeCookie.value}`])
      .expect(200);
    expect(
      deviceLimitBlockedResponseSchema.parse(statusRes.body).activeDevices,
    ).toHaveLength(2);

    // Both existing devices remain signed in before self-removal
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${login1Again.accessCookie.value}`])
      .expect(200);
  });

  it('self-removes 1 device from blocked screen, immediately revokes its RefreshSession, enforces 30-day cooldown, and frees the slot', async () => {
    const login1 = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'sr-d1',
      studentProfile,
      '/student',
      { deviceId: DEVICE_1, userAgent: CHROME_WIN_UA },
    );
    await onboardStudent(login1.accessCookie.value);

    const login2 = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'sr-d2',
      studentProfile,
      '/student',
      { deviceId: DEVICE_2, userAgent: SAFARI_IPHONE_UA },
    );

    const blockedHtml = await startAndCallbackGoogleSignIn(
      app,
      fakeGoogle,
      'sr-d3-blocked',
      studentProfile,
      { deviceId: DEVICE_3, userAgent: FIREFOX_LINUX_UA, acceptHtml: true },
    );
    const challengeCookie = extractCookiePair(
      blockedHtml.setCookies,
      'ma3afer_device_challenge',
    );

    const limitStatus = await request(app.getHttpServer())
      .get('/auth/device-limit')
      .set('Cookie', [`ma3afer_device_challenge=${challengeCookie.value}`])
      .expect(200);
    const device1Row = deviceLimitBlockedResponseSchema
      .parse(limitStatus.body)
      .activeDevices.find((d) => d.label === 'Chrome · Windows');
    expect(device1Row).toBeDefined();

    // Self-remove Device 1 from the blocked-device challenge flow
    const removeRes = await request(app.getHttpServer())
      .post('/auth/device-limit/self-remove')
      .set('Cookie', [`ma3afer_device_challenge=${challengeCookie.value}`])
      .send({ deviceId: device1Row!.id })
      .expect(200);

    const parsedRemove = selfRemoveDeviceResponseSchema.parse(removeRes.body);
    expect(parsedRemove.removedDeviceId).toBe(device1Row!.id);
    expect(parsedRemove.nextSelfRemovalAvailableAt).not.toBeNull();

    // Device 1's access AND refresh cookies are immediately rejected
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${login1.accessCookie.value}`])
      .expect(401);
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [`ma3afer_refresh=${login1.refreshCookie.value}`])
      .expect(401);

    // Device 2's session remains active
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${login2.accessCookie.value}`])
      .expect(200);

    // Device 3 can now sign in cleanly into the freed slot
    const login3 = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'sr-d3-success',
      studentProfile,
      '/student',
      { deviceId: DEVICE_3, userAgent: FIREFOX_LINUX_UA },
    );

    // Attempting a 2nd self-removal within 30 days (including 1s before 30 days) is rejected.
    // Refresh the session because the 15-minute access JWT expired across the 30-day jump.
    fakeClock.advanceMs(DEVICE_SELF_REMOVAL_COOLDOWN_MS - 1_000);
    const refresh3 = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', [`ma3afer_refresh=${login3.refreshCookie.value}`])
      .expect(200);
    const refreshedAccess3 = extractCookiePair(
      getSetCookieHeaders(refresh3.headers),
      'ma3afer_access',
    );

    const listDuringCooldown = await request(app.getHttpServer())
      .get('/devices')
      .set('Cookie', [`ma3afer_access=${refreshedAccess3.value}`])
      .expect(200);
    const parsedCooldownList = deviceListResponseSchema.parse(
      listDuringCooldown.body,
    );
    expect(parsedCooldownList.canSelfRemove).toBe(false);
    expect(parsedCooldownList.nextSelfRemovalAvailableAt).not.toBeNull();

    const device2Id = parsedCooldownList.devices.find(
      (d) => d.label === 'Safari · iPhone',
    )!.id;
    const cooldownErr = await request(app.getHttpServer())
      .delete(`/devices/${device2Id}`)
      .set('Cookie', [`ma3afer_access=${refreshedAccess3.value}`])
      .expect(403);
    expect(cooldownErr.body).toMatchObject({
      code: DEVICE_ERROR_CODES.DEVICE_SELF_REMOVAL_COOLDOWN,
      message: expect.stringMatching(/30|الدعم|المسؤول/) as unknown,
    });

    // Advancing past 30 days allows self-removal again (including removing current device, which clears cookies)
    fakeClock.advanceMs(2_000);
    const device3Id = parsedCooldownList.devices.find((d) => d.isCurrent)!.id;
    const removeAfterCooldown = await request(app.getHttpServer())
      .delete(`/devices/${device3Id.toUpperCase()}`)
      .set('Cookie', [`ma3afer_access=${refreshedAccess3.value}`])
      .expect(200);
    expect(
      selfRemoveDeviceResponseSchema.parse(removeAfterCooldown.body)
        .removedCurrentDevice,
    ).toBe(true);
    const clearedAfterRemove = getSetCookieHeaders(removeAfterCooldown.headers);
    expect(
      clearedAfterRemove.some((c) => c.startsWith('ma3afer_access=;')),
    ).toBe(true);
    expect(
      clearedAfterRemove.some((c) => c.startsWith('ma3afer_refresh=;')),
    ).toBe(true);

    // Device 3's token is now revoked as well
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', [`ma3afer_access=${refreshedAccess3.value}`])
      .expect(401);
  });

  it('exempts Teachers and Admins from the 2-device Registered Device limit across 3+ devices', async () => {
    const teacherProfile = {
      providerId: 'google-sub-devices-teacher',
      email: 'devices.teacher@mo3afer.com',
      emailVerified: true,
      displayName: 'أستاذ كريم',
      avatarUrl: null,
    };

    const t1 = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      't-d1',
      teacherProfile,
      '/teacher/apply',
      { deviceId: DEVICE_1, userAgent: CHROME_WIN_UA },
    );
    await request(app.getHttpServer())
      .post('/onboarding/teacher')
      .set('Cookie', [`ma3afer_access=${t1.accessCookie.value}`])
      .expect(200);

    await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      't-d2',
      teacherProfile,
      '/teacher/apply',
      { deviceId: DEVICE_2, userAgent: SAFARI_IPHONE_UA },
    );
    const t3 = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      't-d3',
      teacherProfile,
      '/teacher/apply',
      { deviceId: DEVICE_3, userAgent: FIREFOX_LINUX_UA },
    );
    const teacherDevices = await request(app.getHttpServer())
      .get('/devices')
      .set('Cookie', [`ma3afer_access=${t3.accessCookie.value}`])
      .expect(200);
    expect(deviceListResponseSchema.parse(teacherDevices.body)).toMatchObject({
      exempt: true,
      devices: expect.arrayContaining([
        expect.objectContaining({ isCurrent: true }),
      ]) as unknown,
    });
    expect(
      deviceListResponseSchema.parse(teacherDevices.body).devices,
    ).toHaveLength(3);

    // Admin exemption across 4 distinct devices
    const adminProfile = {
      providerId: 'google-sub-devices-admin',
      email: 'devices.admin@mo3afer.com',
      emailVerified: true,
      displayName: 'مسؤول',
      avatarUrl: null,
    };
    await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'a-d1',
      adminProfile,
      '/admin',
      { deviceId: DEVICE_1, userAgent: CHROME_WIN_UA },
    );
    await promoteUserToAdmin(prisma, 'devices.admin@mo3afer.com');
    await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'a-d2',
      adminProfile,
      '/admin',
      { deviceId: DEVICE_2, userAgent: SAFARI_IPHONE_UA },
    );
    await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'a-d3',
      adminProfile,
      '/admin',
      { deviceId: DEVICE_3, userAgent: FIREFOX_LINUX_UA },
    );
    const a4 = await completeGoogleSignInFlow(
      app,
      fakeGoogle,
      'a-d4',
      adminProfile,
      '/admin',
      { deviceId: DEVICE_4, userAgent: CHROME_WIN_UA },
    );
    const adminDevices = await request(app.getHttpServer())
      .get('/devices')
      .set('Cookie', [`ma3afer_access=${a4.accessCookie.value}`])
      .expect(200);
    expect(
      deviceListResponseSchema.parse(adminDevices.body).devices,
    ).toHaveLength(4);
  });
});
