import { createHash } from 'node:crypto';
import type { BunnyStorageDirectUploadAuthorization } from '@ma3afer/shared';
import { FakeBunnyStorageClient } from './helpers/fake-bunny-storage.client';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { LectureMessageImagesService } from '../src/courses/lecture-message-images.service';
import { NotificationEmails } from '../src/notifications/notification-emails';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakeClock, FakeGoogleOAuthClient } from './helpers/auth-test-helpers';
import { createTestApp } from './helpers/create-test-app';
import { FakeEmailClient } from './helpers/fake-email-client';
import { publishedCourse } from './helpers/published-course';
import { studentClient } from './helpers/student-client';
import { resetTestDatabase } from './helpers/test-database';

describe('Lecture Q&A (PostgreSQL)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let client: ReturnType<typeof studentClient>;
  const bunny = new FakeBunnyStorageClient();
  const google = new FakeGoogleOAuthClient();
  const email = new FakeEmailClient();
  const webBaseUrl = 'http://localhost:3001';
  const start = new Date('2026-12-21T12:00:00Z');
  const clock = new FakeClock(start);
  const http = () => request(app.getHttpServer());
  const question = 'ما الفرق بين السرعة المتوسطة والسرعة اللحظية؟';

  beforeAll(async () => {
    app = await createTestApp({
      googleOAuthClient: google,
      clock,
      bunnyStorageClient: bunny,
      email,
      authConfig: { webBaseUrl },
    });
    if (process.env.STUDY_BROWSER === '1') await app.listen(3000, '127.0.0.1');
    prisma = app.get(PrismaService);
    client = studentClient(app, google);
  });
  beforeEach(async () => {
    clock.advanceMs(start.getTime() - clock.now().getTime());
    bunny.clear();
    email.reset();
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
    const manage =
      '/teacher' + course + '/lectures/' + lecture.id + '/questions';
    const answer = (id: string, text: string) =>
      http()
        .post(manage + '/' + id + '/answer')
        .set('Cookie', cookie)
        .send({ text });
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
      manage,
      answer,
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
    const { author, peer, teacher, lecture, free, manage, path, ask, read } =
      await setup();
    const other = await publishedCourse(prisma, client, 'other');
    const { id } = (await ask(author.cookie).expect(201)).body as {
      id: string;
    };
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
    await email.expectNoConfirmation(app, author.cookie);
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

  it('alerts only the asking Student once and keeps the shared answer behind current access', async () => {
    const { author, peer, study, path, answer, ask, read } = await setup();
    const { id } = (await ask(author.cookie).expect(201)).body as {
      id: string;
    };
    const text = 'نقسم المسافة على الزمن الكلي.';
    await answer(id, text).expect(201);
    await answer(id, text).expect(409);

    const href = study + '#answer-' + id;
    const messageAr = 'أجاب المعلم عن سؤالك في المحاضرة.';
    const linkLabelAr = 'عرض الإجابة';
    const inbox = await client.notifications(author.cookie).expect(200);
    expect(inbox.body).toMatchObject([{ messageAr, linkLabelAr, href }]);
    await client.notifications(peer.cookie).expect(200, []);
    const worker = app.get(NotificationEmails);
    email.send.mockRejectedValueOnce(new Error('timeout'));
    await expect(worker.run(new Date())).rejects.toThrow();
    await worker.run(new Date(Date.now() + 120_000));
    await worker.run(new Date(Date.now() + 240_000));
    const mail = {
      to: 'author@mo3afer.com',
      idempotencyKey: (inbox.body as { id: string }[])[0].id,
      text: [messageAr, '', linkLabelAr, webBaseUrl + href].join('\n'),
    };
    expect(email.send.mock.calls).toEqual([[mail], [mail]]);

    const direct = path + '/' + id;
    const returning = await client.signIn('author');
    for (const cookie of [returning, peer.cookie]) {
      await read(cookie, direct).expect(200, {
        id,
        text: question,
        answer: { text },
      });
    }
    clock.advanceMs(600_000);
    await read(returning, study).expect(404);
    await read(returning, direct).expect(404);
    await client.notifications(returning).expect(200, inbox.body);
  });

  it('leaves no answer or alert when PostgreSQL rejects the write at commit', async () => {
    const { author, answer, ask, read } = await setup();
    const posted = (await ask(author.cookie).expect(201)).body as {
      id: string;
    };
    // Defer failure until the answer and its notification have both been written.
    await prisma.$executeRaw`
      CREATE CONSTRAINT TRIGGER fail_answer AFTER INSERT ON lecture_answers
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_ledger_mutation()
    `;
    try {
      await answer(posted.id, 'إجابة لن تُنشر').expect(500);
    } finally {
      await prisma.$executeRaw`DROP TRIGGER fail_answer ON lecture_answers`;
    }
    await read(author.cookie).expect(200, [posted]);
    await email.expectNoConfirmation(app, author.cookie);
  });

  if (process.env.STUDY_BROWSER === '1') {
    async function emailedAnswerLink() {
      await app.get(NotificationEmails).run(new Date());
      expect(email.send).toHaveBeenCalledTimes(1);
      return email.send.mock.calls[0][0].text.split('\n').at(-1)!;
    }

    // Complete browser sign-ins as the author without leaving the local app.
    function signInAsAuthor() {
      jest
        .spyOn(google, 'buildAuthorizationUrl')
        .mockImplementation(
          ({ redirectUri, state }) =>
            redirectUri + '?code=author&state=' + encodeURIComponent(state),
        );
    }
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('returns to the emailed answer after a network failure and freeing a Registered Device slot', async () => {
      const { chromium } = await import('playwright-core');
      const { author, ask, answer } = await setup();
      const { id } = (await ask(author.cookie).expect(201)).body as {
        id: string;
      };
      const text = 'نقسم المسافة على الزمن الكلي.';
      await answer(id, text).expect(201);
      const link = await emailedAnswerLink();
      // Fill the second slot before opening the link on a third device.
      await client.signIn('author');
      const browser = await chromium.launch({ channel: 'chrome' });
      try {
        const page = await browser.newPage();
        page.setDefaultTimeout(12000);
        await page.route('**/auth/refresh', (route) => route.abort(), {
          times: 1,
        });
        await page.goto(link);
        await page.getByText('تعذّر الاتصال. حاول مرة أخرى.').waitFor();
        await page.getByRole('button', { name: 'إعادة المحاولة' }).click();
        signInAsAuthor();
        await page.getByText('تسجيل الدخول بحساب جوجل').click();
        await page.getByText('إزالة هذا الجهاز وفتح خانة').first().click();
        await page.getByText('تأكيد إزالة الجهاز').click();
        await page.getByText('تسجيل الدخول على هذا الجهاز عبر جوجل').click();
        await page.locator(':focus').getByText(text).waitFor();
        expect(page.url()).toBe(link);
      } finally {
        await browser.close();
      }
    }, 60000);

    it('asks, answers and hides in Arabic across five separate browser sessions', async () => {
      const { chromium } = await import('playwright-core');
      const { author, peer, teacher, outsider, study, course, coursePackage } =
        await setup();
      const other = await publishedCourse(prisma, client, 'other');
      const browser = await chromium.launch({ channel: 'chrome' });
      const url = webBaseUrl;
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
        await context.route(bunny.s3Endpoint + '/**', async (route) => {
          const req = route.request();
          const headers = req.headers();
          const bytes = req.postDataBuffer()!;
          const { status } = bunny.simulateBrowserDirectPut(
            {
              provider: 'BUNNY_STORAGE',
              method: 'PUT',
              uploadUrl: req.url(),
              headers: {
                'Content-Type': headers['content-type'],
                'x-amz-checksum-sha256': headers['x-amz-checksum-sha256'],
              },
              maxSizeBytes: 5242880,
              expiresAt: start.toISOString(),
            },
            bytes,
            clock.now(),
          );
          await route.fulfill({
            status,
            headers: { 'access-control-allow-origin': url },
          });
        });
        const page = await context.newPage();
        await page.goto(url + path);
        return page;
      }

      try {
        const student = await visit(author.cookie, study);
        const photo = { name: 'graph.png', mimeType: 'image/png', buffer: png };
        const picker = student.getByLabel('إرفاق صور');
        await picker.setInputFiles([photo, { ...photo, name: 'notes.png' }]);
        await student.getByRole('button', { name: 'إزالة الصورة 2' }).click();
        await student.getByLabel('سؤالك').fill(question);
        await student.getByRole('button', { name: 'نشر السؤال' }).click();
        await student.getByText(question).waitFor();
        await student.reload();
        await student.getByText(question).waitFor();
        const enrolled = await visit(peer.cookie, study);
        await enrolled.getByText(question).waitFor();
        await enrolled.getByRole('button', { name: 'صورة السؤال 1' }).click();
        await enrolled
          .getByRole('dialog')
          .locator('img')
          .evaluate((image: HTMLImageElement) => image.decode());
        await enrolled.keyboard.press('Escape');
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
        await owner
          .getByLabel('إرفاق صور')
          .setInputFiles([photo, { ...photo, name: 'solution.png' }]);
        await owner.getByLabel('إجابتك').fill(answer);
        await owner.getByRole('button', { name: 'نشر الإجابة' }).click();
        await owner.getByLabel('إجابتك').waitFor({ state: 'detached' });
        await owner.getByText(answer).waitFor();
        const emailLink = await emailedAnswerLink();
        await student.goto(url + '/student');
        const notice = student.getByRole('link', { name: 'عرض الإجابة' });
        await notice.click();
        await student.getByText(answer).waitFor();
        expect(student.url()).toBe(emailLink);
        await student.locator(':focus').getByText(answer).waitFor();

        await student.goto('about:blank');
        await student.context().clearCookies();
        await student.goto(emailLink);
        await student.getByText(/سجّل الدخول بحساب الطالب/).waitFor();
        expect(await student.getByText(answer).count()).toBe(0);
        signInAsAuthor();
        await student.getByText('تسجيل الدخول بحساب جوجل').click();
        await student.locator(':focus').getByText(answer).waitFor();
        expect(student.url()).toBe(emailLink);
        await student.context().clearCookies({ name: 'ma3afer_access' });
        await student.reload();
        await student.locator(':focus').getByText(answer).waitFor();

        await enrolled.reload();
        await enrolled.getByText(answer).waitFor();
        await enrolled
          .getByRole('button', { name: 'صورة الإجابة 2' })
          .locator('img')
          .evaluate((image: HTMLImageElement) => image.decode());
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
        await student.getByText('هذه الإجابة غير متاحة.').waitFor();
        expect(
          await student
            .getByRole('button', { name: /صورة السؤال|صورة الإجابة/ })
            .count(),
        ).toBe(0);
        expect(await student.getByText(answer).count()).toBe(0);
        expect(await student.getByText(question).count()).toBe(0);
        clock.advanceMs(600_000);
        await student.reload();
        await student.getByText(/انتهت صلاحية الوصول/).waitFor();
        expect(await student.getByText(answer).count()).toBe(0);
      } finally {
        await browser.close();
      }
    }, 90000);
  }

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  const metadata = (bytes: Buffer) => ({
    mimeType: 'image/png',
    fileSizeBytes: bytes.length,
    checksumSha256: createHash('sha256').update(bytes).digest('base64'),
  });
  function reserve(path: string, cookie: string, bytes = png) {
    return http()
      .post(path + '/images')
      .set('Cookie', cookie)
      .send(metadata(bytes));
  }
  async function upload(path: string, cookie: string, bytes = png) {
    const { id, upload } = (await reserve(path, cookie, bytes).expect(201))
      .body as { id: string; upload: BunnyStorageDirectUploadAuthorization };
    expect(
      bunny.simulateBrowserDirectPut(upload, bytes, clock.now()).stored,
    ).toBe(true);
    return id;
  }

  it('publishes ordered question images once and checks access on every image request', async () => {
    const { path, author, peer, outsider, teacher, read, coursePackage } =
      await setup();
    await reserve(path, outsider.cookie).expect(404);
    await reserve(path, teacher).expect(403);
    const first = await upload(path, author.cookie);
    const second = await upload(path, author.cookie);
    const imageIds = [second, first];
    const post = (cookie: string, ids = imageIds) =>
      http().post(path).set('Cookie', cookie).send({ imageIds: ids });
    await post(peer.cookie).expect(400);
    await post(author.cookie, [first, first]).expect(400);
    const posted = (await post(author.cookie).expect(201)).body as {
      id: string;
    };
    expect(posted).toMatchObject({ text: '', imageIds });
    await post(author.cookie).expect(400);
    expect((await read(peer.cookie).expect(200)).body).toEqual([posted]);
    const image = path + '/' + posted.id + '/images/' + first;
    await http().get(image).expect(401);
    await read(outsider.cookie, image).expect(404);
    const result = await read(peer.cookie, image).expect(200);
    expect(result.headers['cache-control']).toContain('no-store');
    expect(result.headers.location).toBeUndefined();
    expect(result.headers['content-type']).toBe('image/png');
    expect(result.body).toEqual(png);
    await prisma.packageLecture.deleteMany({
      where: { packageId: coursePackage.id },
    });
    await read(peer.cookie, image).expect(404);
  });

  it('binds answer images to the owning Teacher and the exact question, then hides both sets from Students', async () => {
    const { path, author, peer, teacher, manage, ask, read } = await setup();
    const other = await publishedCourse(prisma, client, 'other');
    const photo = await upload(path, author.cookie);
    const { id } = (
      await http()
        .post(path)
        .set('Cookie', author.cookie)
        .send({ text: question, imageIds: [photo] })
        .expect(201)
    ).body as { id: string };
    const second = (await ask(author.cookie, 'سؤال آخر').expect(201)).body as {
      id: string;
    };
    const target = manage + '/' + id;
    const answer = target + '/answer';
    await reserve(answer, other.cookie).expect(404);
    await reserve(answer, peer.cookie).expect(403);
    await read(other.cookie, target + '/images/' + photo).expect(404);
    await read(teacher, target + '/images/' + photo).expect(200);
    const corrupt = await upload(answer, teacher, png.subarray(0, 32));
    await http()
      .post(answer)
      .set('Cookie', teacher)
      .send({ imageIds: [corrupt] })
      .expect(400);
    const solution = await upload(answer, teacher);
    const graph = await upload(answer, teacher);
    const body = { text: 'انظر إلى الرسم.', imageIds: [solution, graph] };
    const direct = path + '/' + id;
    await read(peer.cookie, direct + '/images/' + solution).expect(404);
    await http()
      .post(manage + '/' + second.id + '/answer')
      .set('Cookie', teacher)
      .send(body)
      .expect(400);
    await http().post(answer).set('Cookie', teacher).send(body).expect(201);
    await reserve(answer, teacher).expect(409);
    expect((await read(peer.cookie, direct).expect(200)).body).toMatchObject({
      imageIds: [photo],
      answer: body,
    });
    expect((await read(teacher, manage).expect(200)).body).toContainEqual(
      expect.objectContaining({ id, answer: body }),
    );
    for (const image of [photo, solution, graph]) {
      await read(peer.cookie, direct + '/images/' + image).expect(200);
      await read(
        author.cookie,
        path + '/' + second.id + '/images/' + image,
      ).expect(404);
    }
    await http()
      .post(target + '/hide')
      .set('Cookie', teacher)
      .expect(204);
    for (const image of [photo, solution, graph]) {
      await read(author.cookie, direct + '/images/' + image).expect(404);
      await read(teacher, target + '/images/' + image).expect(200);
    }
  });

  it('rejects missing, oversized, mislabeled and excessive images without publishing partial questions', async () => {
    const { author, ask, read, path } = await setup();
    const post = (imageIds: string[]) =>
      http()
        .post(path)
        .set('Cookie', author.cookie)
        .send({ text: question, imageIds });
    for (const override of [
      { mimeType: 'image/svg+xml' },
      { fileSizeBytes: 5242881 },
    ]) {
      await http()
        .post(path + '/images')
        .set('Cookie', author.cookie)
        .send({ ...metadata(png), ...override })
        .expect(400);
    }
    const pending = (await reserve(path, author.cookie).expect(201)).body as {
      id: string;
    };
    await post([pending.id]).expect(400);
    const ids = await Promise.all(
      Array.from({ length: 5 }, () => upload(path, author.cookie)),
    );
    await post(ids).expect(400);
    const fake = await upload(
      path,
      author.cookie,
      Buffer.from('<html>not an image</html>'),
    );
    await post([ids[0], fake]).expect(400);
    expect((await read(author.cookie).expect(200)).body).toEqual([]);
    await post(ids.slice(0, 4)).expect(201);
    await ask(author.cookie).expect(201);
  });

  it('clears abandoned uploads after expiry without removing published images', async () => {
    const { author, path, teacher, manage, read } = await setup();
    const saved = await upload(path, author.cookie);
    const abandoned = await upload(path, author.cookie);
    const { id } = (
      await http()
        .post(path)
        .set('Cookie', author.cookie)
        .send({ imageIds: [saved] })
        .expect(201)
    ).body as { id: string };
    const cleanup = app.get(LectureMessageImagesService);
    await cleanup.removeAbandonedUploads();
    expect(bunny.objects.size).toBe(2);
    await prisma.lectureMessageImage.updateMany({
      where: { id: { in: [saved, abandoned] } },
      data: { expiresAt: new Date(start.getTime() - 2 * 60 * 60_000) },
    });
    await cleanup.removeAbandonedUploads();
    expect(bunny.objects.size).toBe(1);
    expect(
      await prisma.lectureMessageImage.findUnique({ where: { id: abandoned } }),
    ).toBeNull();
    await read(teacher, manage + '/' + id + '/images/' + saved).expect(200);
  });

  it('publishes a single question when two tabs submit the same upload together', async () => {
    const { author, path, read } = await setup();
    const image = await upload(path, author.cookie);
    const submit = () =>
      http()
        .post(path)
        .set('Cookie', author.cookie)
        .send({ imageIds: [image] });
    const replies = await Promise.all([submit(), submit()]);
    expect(replies.map((r) => r.status).sort()).toEqual([201, 400]);
    expect((await read(author.cookie).expect(200)).body).toHaveLength(1);
  });
});
