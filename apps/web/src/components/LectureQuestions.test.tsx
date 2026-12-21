import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { LectureQuestions } from './LectureQuestions';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('lets the Teacher recover from an answer posted in another tab at the affected question', async () => {
  const copy = getMessages().lectureQuestions;
  const question = { id: 'id', text: 'ما السرعة اللحظية؟', hidden: false };
  const answer = { text: 'قراءة عداد السرعة.' };
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json([{ ...question, answer: null }]))
      .mockResolvedValueOnce(Response.json({}, { status: 409 }))
      .mockResolvedValueOnce(Response.json([{ ...question, answer }])),
  );
  render(
    <LectureQuestions
      courseId="course"
      lectureId="lecture"
      teacher
      copy={copy}
    />,
  );
  const row = within(await screen.findByRole('listitem'));
  fireEvent.change(row.getByLabelText(copy.answer), {
    target: { value: 'إجابة أخرى' },
  });
  fireEvent.click(row.getByRole('button', { name: copy.reply }));
  expect(await row.findByRole('alert')).toHaveTextContent(copy.conflict);
  fireEvent.click(row.getByRole('button', { name: copy.refresh }));
  expect(await row.findByText(answer.text)).toBeVisible();
  expect(row.queryByLabelText(copy.answer)).toBeNull();
});
