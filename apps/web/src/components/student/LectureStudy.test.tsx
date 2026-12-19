import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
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
      { id: 'first', type: 'VIDEO', title: 'المقدمة' },
      { id: 'second', type: 'VIDEO', title: 'الشرح' },
    ],
  };
  const fetch = vi.fn(async (request: Request) => {
    if (request.url.endsWith('/lectures/lecture'))
      return Response.json(lecture);
    if (
      request.method === 'POST' &&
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
    await act(() => vi.advanceTimersByTimeAsync(29_000));
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(screen.getByTitle('الشرح')).toBe(frame);
    expect(frame).toHaveAttribute(
      'src',
      expect.stringContaining('token=initial'),
    );
    await act(() => vi.advanceTimersByTimeAsync(29_000));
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
  await act(() => vi.advanceTimersByTimeAsync(31_000));
  expect(screen.getByTitle('الشرح')).toBe(frame);
  expect(screen.getByText(phone)).toBeVisible();
});
