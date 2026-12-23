import {
  deviceListResponseSchema,
  studentHomeResponseSchema,
  studentDeviceSearchResultSchema,
} from '@ma3afer/shared';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { GRADE_IDS, TRACK_IDS } from '../../src/catalog/academic-catalog.seed';
import {
  type FakeGoogleOAuthClient,
  completeGoogleSignInFlow,
} from './auth-test-helpers';

export function studentClient(
  app: INestApplication<App>,
  google: FakeGoogleOAuthClient,
) {
  async function signIn(name: string, deviceId?: string) {
    const login = await completeGoogleSignInFlow(
      app,
      google,
      name,
      {
        providerId: name,
        email: name + '@mo3afer.com',
        emailVerified: true,
        displayName: 'يوسف خالد',
        avatarUrl: null,
      },
      undefined,
      { deviceId },
    );
    return 'ma3afer_access=' + login.accessCookie.value;
  }

  async function student(name: string, phone = '01012345678') {
    const cookie = await signIn(name);
    const response = await request(app.getHttpServer())
      .post('/onboarding/student')
      .set('Cookie', cookie)
      .send({
        fullNameAr: 'يوسف خالد',
        phone,
        parentPhone: '01555551234',
        gradeId: GRADE_IDS.SECONDARY_2,
        trackId: TRACK_IDS.BACCALAUREATE_ENGINEERING_CS,
        governorate: 'ALEXANDRIA',
      })
      .expect(201);
    const home = studentHomeResponseSchema.parse(response.body);
    return { cookie, id: home.user.id, profileId: home.profile.id };
  }

  const requestCode = (cookie: string) =>
    request(app.getHttpServer())
      .post('/student/phone-verification/request')
      .set('Cookie', cookie);
  const confirm = (cookie: string, code: string) =>
    request(app.getHttpServer())
      .post('/student/phone-verification/confirm')
      .set('Cookie', cookie)
      .send({ code });

  async function searchAccounts(cookie: string, query: string) {
    const result = await request(app.getHttpServer())
      .post('/admin/student-devices/search')
      .set('Cookie', cookie)
      .send({ query })
      .expect(200);
    return studentDeviceSearchResultSchema.parse(result.body);
  }

  async function phoneClaim(cookie: string, email: string) {
    const {
      students: [student],
    } = await searchAccounts(cookie, email);
    if (!student?.phoneConflict || !student.phone)
      throw new Error('Expected blocked claim');
    const { claimId, holderId } = student.phoneConflict;
    return { claimId, holderId, claimantId: student.id, phone: student.phone };
  }

  async function releasePhone(admin: string, latestCode: () => string) {
    const claimant = await student('claimant');
    await requestCode(claimant.cookie).expect(200);
    await confirm(claimant.cookie, latestCode()).expect(409);
    const claim = await phoneClaim(admin, 'claimant@mo3afer.com');
    await request(app.getHttpServer())
      .post('/admin/phone-conflicts/resolve')
      .set('Cookie', admin)
      .send({ ...claim, action: 'RELEASE' })
      .expect(201);
    return claimant;
  }

  function wallet(cookie: string) {
    return request(app.getHttpServer())
      .get('/student/wallet')
      .set('Cookie', cookie);
  }

  function notifications(cookie: string) {
    return request(app.getHttpServer())
      .get('/student/notifications')
      .set('Cookie', cookie);
  }

  function teacherReport(cookie: string, courseId: string, profileId: string) {
    return request(app.getHttpServer())
      .get(`/teacher/courses/${courseId}/students/${profileId}/report`)
      .set('Cookie', cookie);
  }

  return {
    signIn,
    student,
    releasePhone,
    searchAccounts,
    phoneClaim,
    requestCode,
    confirm,
    wallet,
    notifications,
    teacherReport,
  };
}

export async function listRegisteredDevices(
  app: INestApplication<App>,
  cookie: string,
) {
  const response = await request(app.getHttpServer())
    .get('/devices')
    .set('Cookie', cookie)
    .expect(200);
  return deviceListResponseSchema.parse(response.body);
}

export function resetStudentDevices(
  app: INestApplication<App>,
  studentId: string,
  deviceIds: string[],
  registrationVersion = 1,
) {
  return request(app.getHttpServer())
    .post('/admin/student-devices/reset')
    .send({
      studentId,
      devices: deviceIds.map((id) => ({ id, registrationVersion })),
    });
}
