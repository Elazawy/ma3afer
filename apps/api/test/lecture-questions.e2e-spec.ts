import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { publishedCourse } from './helpers/published-course';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

describe('Lecture Q&A (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  const google = new FakeGoogleOAuthClient();
  const start = new Date('2026-12-21T12:00:00Z');
  const clock = new FakeClock(start);
  const http = () => request(app.getHttpServer());
  const question = 'ما الفرق بين السرعة المتوسطة والسرعة اللحظية؟';

  beforeAll(async () => {
    app = await createTestApp({ googleOAuthClient: google, clock });
    if (process.env.STUDY_BROWSER === '1') await app.listen(3000, '127.0.0.1');
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    clock.advanceMs(start.getTime() - clock.now().getTime());
    await resetTestDatabase(prisma);
  });
  afterAll(async () => app.close());

  async function setup() {
    const { lecture, free, coursePackage, cookie } = await publishedCourse(
      prisma,
      client,
    );
    const author = await client.student('author');
    const peer = await client.student('peer', '01112345678');
    const outsider = await client.student('outsider', '01212345678');
    const expiresAt = new Date(start.getTime() + 600_000);
    await prisma.entitlement.createMany({
      data: [
        { studentId: author.id, lectureId: lecture.id, expiresAt },
        { studentId: peer.id, packageId: coursePackage.id, expiresAt },
      ],
    });
    const course = '/courses/' + coursePackage.courseId;
    const study = '/student' + course + '/lectures/' + lecture.id;
    const path = study + '/questions';
    const ask = (who: string, text = question) =>
      http().post(path).set('Cookie', who).send({ text });
    const read = (who: string, url = path) =>
      http().get(url).set('Cookie', who);
    return {
      author,
      peer,
      outsider,
      lecture,
      free,
      coursePackage,
      course,
      study,
      teacher: cookie,
      path,
      ask,
      read,
    };
  }

  it('shares a posted question only with Students who currently have access to this Lecture', async () => {
    const { author, peer, outsider, coursePackage, path, ask, read } =
      await setup();
    await http().get(path).expect(401);
    await ask(author.cookie, '   ').expect(400);
    await ask(outsider.cookie).expect(404);
    const posted = (
      await ask(author.cookie, '  ' + question + '  ').expect(201)
    ).body as { id: string };
    expect(posted).toMatchObject({ text: question });
    const direct = path + '/' + posted.id;
    for (const student of [author, peer]) {
      expect((await read(student.cookie).expect(200)).body).toEqual([posted]);
      expect((await read(student.cookie, direct).expect(200)).body).toEqual(
        posted,
      );
    }
    await read(outsider.cookie, direct).expect(404);
    await http().get(direct).expect(401);
    await ask(peer.cookie, 'هل يمكن توضيح ذلك بمثال؟').expect(201);
    await prisma.packageLecture.deleteMany({
      where: { packageId: coursePackage.id },
    });
    await read(peer.cookie).expect(404);
    await read(peer.cookie, direct).expect(404);
    await ask(peer.cookie).expect(404);
    clock.advanceMs(600_000);
    await read(author.cookie, direct).expect(404);
    await ask(author.cookie).expect(404);
  });

  it('allows only the owner to answer once and hide the entire question, scoped to its Lecture', async () => {
    const { author, peer, teacher, lecture, free, course, path, ask, read } =
      await setup();
    const other = await publishedCourse(prisma, client, 'other');
    const { id } = (await ask(author.cookie).expect(201)).body as {
      id: string;
    };
    const manage =
      '/teacher' + course + '/lectures/' + lecture.id + '/questions';
    const direct = path + '/' + id;
    const target = manage + '/' + id;
    const answer = (cookie: string, url = target) =>
      http()
        .post(url + '/answer')
        .set('Cookie', cookie)
        .send({ text: 'نحسب المتوسط بقسمة المسافة على الزمن الكلي.' });
    const hide = (cookie: string, url = target) =>
      http()
        .post(url + '/hide')
        .set('Cookie', cookie);
    await read(other.cookie, manage).expect(404);
    await answer(other.cookie).expect(404);
    await hide(other.cookie).expect(404);
    await ask(teacher).expect(403);
    await answer(author.cookie).expect(403);
    await hide(peer.cookie).expect(403);
    const wrong = target.replace(lecture.id, free.id);
    await answer(teacher, wrong).expect(404);
    await hide(teacher, wrong).expect(404);
    await prisma.entitlement.create({
      data: {
        studentId: author.id,
        lectureId: free.id,
        expiresAt: new Date(start.getTime() + 600_000),
      },
    });
    await read(author.cookie, direct.replace(lecture.id, free.id)).expect(404);
    expect((await read(teacher, manage).expect(200)).body).toMatchObject([
      { id, text: question, answer: null },
    ]);
    const replies = await Promise.all([answer(teacher), answer(teacher)]);
    expect(replies.map((r) => r.status).sort()).toEqual([201, 409]);
    const answered = {
      id,
      text: question,
      answer: { text: 'نحسب المتوسط بقسمة المسافة على الزمن الكلي.' },
    };
    expect((await read(peer.cookie).expect(200)).body).toEqual([answered]);
    expect((await read(author.cookie, direct).expect(200)).body).toEqual(
      answered,
    );
    await hide(teacher).expect(204);
    expect((await read(peer.cookie).expect(200)).body).toEqual([]);
    await read(author.cookie, direct).expect(404);
    await answer(teacher).expect(404);
    expect((await read(teacher, manage).expect(200)).body).toMatchObject([
      { ...answered, hidden: true },
    ]);
  });

  if (process.env.STUDY_BROWSER === '1') {
    it('asks, answers and hides in Arabic across five separate browser sessions', async () => {
      const { chromium } = await import('playwright-core');
      const { author, peer, teacher, outsider, study, course, coursePackage } =
        await setup();
      const other = await publishedCourse(prisma, client, 'other');
      const browser = await chromium.launch({ channel: 'chrome' });
      const url = 'http://localhost:3001';
      async function visit(cookie: string, path: string) {
        const context = await browser.newContext({
          viewport: { width: 390, height: 844 },
        });
        context.setDefaultTimeout(12000);
        await context.addCookies([
          {
            name: 'ma3afer_access',
            value: cookie.slice('ma3afer_access='.length),
            url,
          },
        ]);
        await context.clock.install({ time: start });
        const page = await context.newPage();
        await page.goto(url + path);
        return page;
      }

      try {
        const student = await visit(author.cookie, study);
        await student.getByLabel('سؤالك').fill(question);
        await student.getByRole('button', { name: 'نشر السؤال' }).click();
        await student.getByText(question).waitFor();
        await student.reload();
        await student.getByText(question).waitFor();
        const enrolled = await visit(peer.cookie, study);
        await enrolled.getByText(question).waitFor();
        expect(await enrolled.getByLabel('إجابتك').count()).toBe(0);
        const visitor = await visit(outsider.cookie, study);
        await visitor.getByText(/انتهت صلاحية الوصول/).waitFor();
        expect(await visitor.getByText(question).count()).toBe(0);
        const editor = '/teacher' + course;
        const unrelated = await visit(other.cookie, editor);
        await unrelated.getByText('مسودة الكورس غير موجودة').waitFor();
        expect(await unrelated.getByText(question).count()).toBe(0);
        const owner = await visit(teacher, editor);
        await owner.setViewportSize({ width: 1280, height: 940 });
        await owner
          .getByRole('button', { name: /أسئلة المحاضرة.*السرعة/ })
          .click();
        await owner.getByText(question).waitFor();
        const answer =
          'السرعة المتوسطة هي المسافة الكلية مقسومة على الزمن الكلي، أما اللحظية فهي قراءة عداد السرعة في لحظة معينة.';
        await owner.getByLabel('إجابتك').fill(answer);
        await owner.getByRole('button', { name: 'نشر الإجابة' }).click();
        await owner.getByText(answer).waitFor();
        await enrolled.reload();
        await enrolled.getByText(answer).waitFor();
        await prisma.entitlement.updateMany({
          where: { packageId: coursePackage.id },
          data: { revokedAt: clock.now(), supersededAt: clock.now() },
        });
        await enrolled.getByLabel('سؤالك').fill('هل يمكن توضيح ذلك بمثال؟');
        await enrolled.getByRole('button', { name: 'نشر السؤال' }).click();
        await enrolled.getByText(/انتهت صلاحية الوصول/).waitFor();
        expect(await enrolled.getByText(question).count()).toBe(0);
        await owner.getByRole('button', { name: 'إخفاء السؤال' }).click();
        await owner.getByRole('button', { name: 'تأكيد الإخفاء' }).click();
        await owner.getByText('مخفي عن الطلاب').waitFor();
        await student.reload();
        await student.getByText('لا توجد أسئلة بعد.').waitFor();
        expect(await student.getByText(answer).count()).toBe(0);
        expect(await student.getByText(question).count()).toBe(0);
      } finally {
        await browser.close();
      }
    }, 90000);
  }
});
