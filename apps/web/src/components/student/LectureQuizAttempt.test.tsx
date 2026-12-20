import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { LectureStudy } from './LectureStudy';

const messages = getMessages('ar');
const lecture = (
  <LectureStudy courseId="course" lectureId="lecture" messages={messages} />
);
const item = { id: 'quiz', type: 'QUIZ', title: 'الحركة', quizAvailable: true };
const study = (items: unknown[]) =>
  Response.json({
    title: 'السرعة',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    items,
  });
const attempt = {
  attemptId: 'first',
  passingScorePercent: 75,
  questions: [
    {
      id: 'q1',
      type: 'MCQ',
      prompt: 'احسب $v$',
      imageUrl: 'https://cdn.test/graph.png',
      options: [
        { id: 'a', text: '$2$' },
        { id: 'b', text: '', imageUrl: 'https://cdn.test/answer.png' },
      ],
    },
    {
      id: 'q2',
      type: 'TRUE_FALSE',
      prompt: 'السرعة ثابتة',
      options: [
        { id: 'c', text: 'صح' },
        { id: 'd', text: 'خطأ' },
      ],
    },
  ],
};
const failed = {
  attemptId: 'first',
  correctCount: 1,
  questionCount: 2,
  passingScorePercent: 75,
  passed: false,
};

afterEach(() => vi.unstubAllGlobals());

it('answers an Arabic Quiz with images, math and both question types, then retries a failed attempt', async () => {
  const requests: unknown[] = [];
  const fetch = vi.fn(async (request: Request) => {
    if (request.url.endsWith('/lectures/lecture')) return study([item]);
    if (
      request.method === 'POST' &&
      request.url.endsWith('/items/quiz/quiz/attempts')
    )
      return Response.json({
        ...attempt,
        attemptId: requests.length ? 'second' : 'first',
      });
    if (request.method === 'POST' && request.url.endsWith('/submit')) {
      requests.push(await request.json());
      if (request.url.endsWith('/first/submit')) return Response.json(failed);
      if (request.url.endsWith('/second/submit'))
        return Response.json({
          ...failed,
          attemptId: 'second',
          correctCount: 2,
          passed: true,
        });
    }
    return new Response(null, { status: 404 });
  });
  vi.stubGlobal('fetch', fetch);
  const { container } = render(lecture);
  fireEvent.click(await screen.findByRole('button', { name: /ابدأ الاختبار/ }));
  const prompt = await screen.findByText(/احسب/);
  expect(prompt.closest('[dir="rtl"]')).toBeTruthy();
  expect(container.querySelectorAll('[dir="ltr"] .katex')).toHaveLength(2);
  expect(screen.getByAltText('صورة السؤال 1')).toHaveAttribute(
    'src',
    'https://cdn.test/graph.png',
  );
  const image = screen.getByAltText(/صورة الاختيار 2/);
  expect(image).toHaveAttribute('src', 'https://cdn.test/answer.png');
  fireEvent.click(image);
  fireEvent.click(screen.getByText('صح'));
  fireEvent.click(screen.getByRole('button', { name: 'إرسال الإجابات' }));
  expect(await screen.findByText(/لم تجتز الاختبار/)).toBeVisible();
  expect(screen.getByText(/1 من 2/)).toBeVisible();
  expect(requests).toEqual([
    {
      answers: [
        { questionId: 'q1', optionId: 'b' },
        { questionId: 'q2', optionId: 'c' },
      ],
    },
  ]);
  fireEvent.click(screen.getByRole('button', { name: /إعادة المحاولة/ }));
  const radios = await screen.findAllByRole('radio');
  for (const radio of radios) expect(radio).not.toBeChecked();
  fireEvent.click(radios[0]!);
  fireEvent.click(screen.getByText('خطأ'));
  fireEvent.click(screen.getByRole('button', { name: 'إرسال الإجابات' }));
  expect(await screen.findByText(/اجتزت الاختبار/)).toBeVisible();
  expect(screen.getByText(/2 من 2/)).toBeVisible();
  expect(screen.queryByRole('radio')).toBeNull();
});

it('shows the saved result on return and explains unavailable settings without offering a start', async () => {
  vi.stubGlobal('fetch', async () =>
    study([
      { ...item, quizResult: { ...failed, passed: true, correctCount: 2 } },
      { ...item, id: 'timed', quizAvailable: false, title: 'السرعة في دقيقة' },
    ]),
  );
  render(lecture);
  expect(await screen.findByText(/اجتزت الاختبار/)).toBeVisible();
  expect(screen.getByText(/2 من 2/)).toBeVisible();
  expect(screen.getByText(/الترتيب العشوائي/)).toBeVisible();
  expect(
    screen.queryByRole('button', { name: /ابدأ الاختبار|إعادة المحاولة/ }),
  ).toBeNull();
});

it('preserves the selected answers while refreshing an expired login during an untimed Quiz', async () => {
  const expired = () => Response.json({}, { status: 401 });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(study([item]))
    .mockResolvedValueOnce(Response.json(attempt))
    .mockResolvedValueOnce(expired())
    .mockResolvedValueOnce(expired())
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
    .mockResolvedValueOnce(Response.json(failed));
  vi.stubGlobal('fetch', fetch);
  render(lecture);
  fireEvent.click(await screen.findByRole('button', { name: /ابدأ الاختبار/ }));
  fireEvent.click(await screen.findByAltText(/صورة الاختيار 2/));
  fireEvent.click(screen.getByText('صح'));
  fireEvent.click(screen.getByRole('button', { name: 'إرسال الإجابات' }));
  expect(await screen.findByText(/لم تجتز الاختبار/)).toBeVisible();
  const submissions = fetch.mock.calls
    .map(([request]) => request as Request)
    .filter((request) => request.url.endsWith('/first/submit'));
  expect(submissions).toHaveLength(2);
  expect(await submissions[1]!.json()).toEqual(await submissions[0]!.json());
});
