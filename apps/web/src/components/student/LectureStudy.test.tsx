import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { studentHome } from './student-home.fixture';
import { LectureStudy } from './LectureStudy';

const phone = '+201012345678';
const messages = getMessages('ar');

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function grant(token: string, clockOffset = 0) {
  return Response.json({
    verifiedPhone: phone,
    sessionId: 'session',
    watchedPercent: 0,
    viewLimit: 4,
    remainingViews: 1,
    validForMs: 30_000,
    expiresAt: new Date(Date.now() + clockOffset + 30_000).toISOString(),
    drmEnabled: true,
    embedUrl: 'https://iframe.mediadelivery.test/embed/123/abc?token=' + token,
  });
}

async function openVideo(...responses: (() => Response | Promise<Response>)[]) {
  vi.useFakeTimers();
  const lecture = {
    title: 'السرعة',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    items: [
      { id: 'first', type: 'VIDEO', title: 'المقدمة', watchedPercent: 100 },
      {
        id: 'second',
        type: 'VIDEO',
        title: 'الشرح',
        viewLimit: 4,
        remainingViews: 1,
      },
    ],
  };
  const fetch = vi.fn(async (request: Request) => {
    if (request.url.endsWith('/student/home'))
      return Response.json(studentHome());
    if (request.url.includes('/student/phone-verification/'))
      return Response.json({
        profileId: studentHome().profile.id,
        phone,
        phoneVerified: request.url.endsWith('/confirm'),
      });
    if (request.url.endsWith('/lectures/lecture'))
      return Response.json(lecture);
    if (
      ['POST', 'PATCH'].includes(request.method) &&
      request.url.endsWith('/items/second/video/playback')
    ) {
      return responses.shift()!();
    }
    return new Response(null, { status: 404 });
  });
  vi.stubGlobal('fetch', fetch);
  await act(async () => {
    render(
      <LectureStudy
        courseId="course"
        lectureId="lecture"
        messages={messages}
      />,
    );
  });
  expect(screen.queryByText(phone)).toBeNull();
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'تشغيل الفيديو الشرح' }),
    );
  });
  return fetch;
}

it.each([-60_000, 60_000])(
  'renews the selected Video without restarting and stops on denial with %i ms clock skew',
  async (clockOffset) => {
    const fetch = await openVideo(
      () => grant('initial', clockOffset),
      () => grant('renewed', clockOffset),
      () => Response.json({}, { status: 404 }),
    );
    const frame = screen.getByTitle('الشرح');
    expect(screen.getByText(phone)).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(screen.getByTitle('الشرح')).toBe(frame);
    expect(frame).toHaveAttribute(
      'src',
      expect.stringContaining('token=initial'),
    );
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.queryByTitle('الشرح')).toBeNull();
    expect(screen.queryByText(phone)).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(/انتهت صلاحية الوصول/);
  },
);

it.each([
  [401, {}, /سجّل الدخول/],
  [403, { code: 'VERIFIED_PHONE_REQUIRED' }, /وثّق رقم هاتفك/],
  [409, {}, /غير جاهز/],
  [503, {}, /تعذّر تشغيل الفيديو/],
] as const)(
  'explains a %i playback denial without showing a player',
  async (status, body, message) => {
    await openVideo(() => Response.json(body, { status }));
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByTitle('الشرح')).toBeNull();
    expect(screen.queryByText(phone)).toBeNull();
  },
);

it('resumes the selected video after verifying a phone corrected by support', async () => {
  await openVideo(
    () => Response.json({ code: 'VERIFIED_PHONE_REQUIRED' }, { status: 403 }),
    () => grant('fresh'),
  );
  fireEvent.click(
    screen.getByRole('button', {
      name: messages.studentHome.phoneVerification.title,
    }),
  );
  await act(async () => {
    fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  });
  expect(screen.queryByTitle('الشرح')).toBeNull();
  fireEvent.change(screen.getByLabelText('رمز التحقق'), {
    target: { value: '123456' },
  });
  await act(async () => {
    fireEvent.click(screen.getByText('تأكيد ومتابعة'));
  });
  expect(screen.getByTitle('الشرح')).toHaveAttribute(
    'src',
    expect.stringContaining('token=fresh'),
  );
  expect(screen.getByText(phone)).toBeVisible();
});

it('removes an expired embed even when renewal hangs and never revives it from a late response', async () => {
  const pending = Promise.withResolvers<Response>();
  await openVideo(
    () => grant('initial'),
    () => pending.promise,
  );
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(screen.queryByTitle('الشرح')).toBeNull();
  await act(async () => {
    pending.resolve(grant('late'));
  });
  expect(screen.queryByTitle('الشرح')).toBeNull();
  expect(screen.queryByText(phone)).toBeNull();
});

it('continues a long Video when the login cookie can be refreshed and access is still granted', async () => {
  const fetch = await openVideo(() => grant('initial'));
  const frame = screen.getByTitle('الشرح');
  fetch
    .mockResolvedValueOnce(Response.json({}, { status: 401 }))
    .mockResolvedValueOnce(Response.json({}, { status: 401 }))
    .mockResolvedValueOnce(
      Response.json({
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'student@example.com',
        displayName: 'أحمد علي',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      }),
    )
    .mockImplementationOnce(async () => grant('renewed'));
  await act(() => vi.advanceTimersByTimeAsync(6_000));
  expect(screen.getByTitle('الشرح')).toBe(frame);
  expect(screen.getByText(phone)).toBeVisible();
});

it('removes a displaced player on its first heartbeat and never starts a new session automatically', async () => {
  const fetch = await openVideo(
    () => grant('initial'),
    () => Response.json({ code: 'PLAYBACK_INACTIVE' }, { status: 409 }),
  );
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(screen.queryByTitle('الشرح')).toBeNull();
  expect(screen.getByRole('alert')).toHaveTextContent(
    /جهاز آخر أو علامة تبويب أخرى/,
  );
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(
    fetch.mock.calls.filter(([request]) => request.method === 'POST'),
  ).toHaveLength(1);
  const heartbeat = fetch.mock.calls.find(
    ([request]) => request.method === 'PATCH',
  )![0];
  expect(await heartbeat.json()).toMatchObject({ sessionId: 'session' });
});

it('keeps the final viewing open at zero remaining and prevents a restart after closing', async () => {
  const lease = () =>
    Response.json({
      verifiedPhone: phone,
      watchedPercent: 70,
      validForMs: 30_000,
      viewLimit: 4,
      remainingViews: 0,
    });
  await openVideo(() => grant('final'), lease, lease);
  const player = screen.getByTitle('الشرح');
  expect(screen.getByText('المشاهدات المتبقية 1 من 4')).toBeVisible();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(screen.getByText('المشاهدات المتبقية 0 من 4')).toBeVisible();
  expect(screen.getByTitle('الشرح')).toBe(player);
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'إغلاق الفيديو الشرح' }),
    );
  });
  expect(
    screen.getByRole('button', { name: 'تشغيل الفيديو الشرح' }),
  ).toBeDisabled();
  expect(
    screen.getByText('استنفدت المشاهدات المتاحة لهذا الفيديو.'),
  ).toBeVisible();
});

it('shows saved progress in RTL and credits only continuous playback on the final stop', async () => {
  const fetch = await openVideo(
    () => grant('initial'),
    () =>
      Response.json({
        watchedPercent: 95,
        validForMs: 0,
        verifiedPhone: phone,
      }),
  );
  expect(screen.getByText('لم تكتمل المحاضرة بعد')).toBeVisible();
  expect(screen.getByText('شاهدت 100٪').closest('[dir]')).toHaveAttribute(
    'dir',
    'rtl',
  );
  const player = screen.getByTitle('الشرح') as HTMLIFrameElement;
  const send = (
    event: string,
    seconds?: number,
    origin = new URL(player.src).origin,
  ) =>
    window.dispatchEvent(
      new MessageEvent('message', {
        source: player.contentWindow,
        origin,
        data: JSON.stringify({
          context: 'player.js',
          event,
          value: JSON.stringify({ seconds }),
        }),
      }),
    );
  await act(async () => {
    send('play');
    send('timeupdate', 0);
    await vi.advanceTimersByTimeAsync(1000);
    send('timeupdate', 1);
    await vi.advanceTimersByTimeAsync(1000);
    send('timeupdate', 3);
    send('seeked');
    send('timeupdate', 18);
    await vi.advanceTimersByTimeAsync(1000);
    send('timeupdate', 19, 'https://untrusted.example');
    send('pause');
    send('timeupdate', 20);
    send('ended');
  });
  const stop = fetch.mock.calls.find(
    ([request]) => request.method === 'PATCH',
  )![0];
  expect(await stop.json()).toEqual({
    sessionId: 'session',
    stop: true,
    segments: [{ startMs: 0, endMs: 1000 }],
  });
  expect(screen.getByText('اكتملت المحاضرة')).toBeVisible();
  expect(screen.getByText('شاهدت 95٪')).toBeVisible();
  expect(screen.queryByTitle('الشرح')).toBeNull();
});

it('cancels a delayed start on close so it cannot take over a later player', async () => {
  const pending = Promise.withResolvers<Response>();
  const fetch = await openVideo(() => pending.promise);
  const start = fetch.mock.calls.find(
    ([request]) => request.method === 'POST',
  )![0];
  await act(async () => {
    fireEvent.click(
      screen.getByRole('button', { name: 'إغلاق الفيديو الشرح' }),
    );
  });
  expect(start.signal.aborted).toBe(true);
  pending.resolve(grant('late'));
});

it('refreshes Lecture Q&A when returning to the tab and removes hidden answers without losing the draft', async () => {
  const question = {
    id: 'id',
    text: 'ما السرعة اللحظية؟',
    answer: { text: 'قراءة عداد السرعة.' },
  };
  let hidden = false;
  vi.stubGlobal('fetch', async (request: Request) => {
    if (request.url.endsWith('/questions'))
      return Response.json(hidden ? [] : [question]);
    return Response.json({
      title: 'السرعة',
      items: [],
      questionsAvailable: true,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
  });
  render(
    <LectureStudy courseId="course" lectureId="lecture" messages={messages} />,
  );
  expect(await screen.findByText(question.answer.text)).toBeVisible();
  const input = screen.getByLabelText('سؤالك');
  fireEvent.change(input, { target: { value: 'هل يمكن توضيح ذلك بمثال؟' } });
  hidden = true;
  fireEvent(document, new Event('visibilitychange'));
  expect(await screen.findByText('لا توجد أسئلة بعد.')).toBeVisible();
  expect(screen.queryByText(question.text)).toBeNull();
  expect(screen.queryByText(question.answer.text)).toBeNull();
  expect(screen.getByLabelText('سؤالك')).toHaveValue(
    'هل يمكن توضيح ذلك بمثال؟',
  );
});
