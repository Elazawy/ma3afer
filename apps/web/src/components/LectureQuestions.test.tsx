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

it('keeps the draft after a failed upload and retries without publishing a partial question', async () => {
  const { File } = await import('node:buffer');
  const { webcrypto } = await import('node:crypto');
  vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL() {
        return 'blob:preview';
      }
      static revokeObjectURL() {}
    },
  );
  const copy = getMessages().lectureQuestions;
  const image = new File(['photo'], 'page.png', { type: 'image/png' });
  const auth = {
    id: 'photo',
    upload: {
      uploadUrl: 'https://storage.test/upload',
      method: 'PUT',
      headers: {},
      maxSizeBytes: 1024,
    },
  };
  const posts: { text: string; imageIds: string[] }[] = [];
  let uploadAttempts = 0;
  vi.stubGlobal('fetch', async (input: Request | string) => {
    if (typeof input === 'string') {
      if (input !== auth.upload.uploadUrl)
        throw new Error('Unexpected upload destination');
      return new Response(null, { status: ++uploadAttempts === 1 ? 503 : 200 });
    }
    if (input.method === 'GET') {
      return Response.json(
        posts.map((post) => ({ ...post, id: 'q', answer: null })),
      );
    }
    if (input.url.endsWith('/images')) return Response.json(auth);
    posts.push(await input.json());
    return Response.json({ id: 'q' });
  });
  render(
    <LectureQuestions
      courseId="c"
      lectureId="l"
      teacher={false}
      reload={vi.fn()}
      copy={copy}
    />,
  );
  const picker = await screen.findByLabelText(copy.attach);
  const post = screen.getByRole('button', { name: copy.post });
  fireEvent.change(picker, {
    target: { files: [new File(['x'], 'bad.svg', { type: 'image/svg+xml' })] },
  });
  expect(screen.getByRole('alert')).toHaveTextContent(copy.invalidImage);
  expect(post).toBeDisabled();
  fireEvent.change(picker, { target: { files: [image] } });
  expect(post).toBeEnabled();
  fireEvent.change(screen.getByLabelText(copy.question), {
    target: { value: 'سؤال' },
  });
  fireEvent.click(post);
  expect(await screen.findByRole('alert')).toHaveTextContent(copy.uploadFailed);
  expect(posts).toEqual([]);
  expect(screen.getByLabelText(copy.question)).toHaveValue('سؤال');
  expect(screen.getByAltText('page.png')).toBeVisible();
  fireEvent.click(post);
  const label = copy.questionImage.replace('{n}', '1');
  const thumbnail = await screen.findByRole('button', { name: label });
  expect(screen.getByText('سؤال')).toBeVisible();
  expect(posts).toEqual([
    {
      text: 'سؤال',
      imageIds: ['photo'],
    },
  ]);
  expect(screen.queryByAltText('page.png')).toBeNull();
  fireEvent.error(within(thumbnail).getByRole('img'));
  fireEvent.click(
    screen.getByRole('button', { name: copy.imageFailed + ' ' + label }),
  );
  expect(within(thumbnail).getByRole('img')).toBeVisible();
});
