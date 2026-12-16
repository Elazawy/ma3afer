import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import PublicTeacherPage from './page';

const teacherId = 'b0000000-0000-4000-8000-000000000001';
const courseId = '70000000-0000-4000-8000-000000000001';
const lectureId = '90000000-0000-4000-8000-000000000001';

afterEach(() => {
  vi.unstubAllGlobals();
});

async function readProfile() {
  const page = await PublicTeacherPage({
    params: Promise.resolve({ teacherId }),
  });
  return new DOMParser().parseFromString(
    renderToStaticMarkup(page),
    'text/html',
  );
}

it('renders current profile details and Course and Free Preview links in signed-out HTML on each visit', async () => {
  const profile = {
    id: teacherId,
    displayName: 'أستاذ نادر',
    bio: 'مدرس فيزياء',
    introVideoUrl: 'https://example.org/intro',
    courses: [
      {
        id: courseId,
        title: 'الكهربية',
        freePreviews: [{ id: lectureId, title: 'قانون أوم' }],
      },
    ],
  };
  const fetchProfile = vi
    .fn()
    .mockResolvedValueOnce(Response.json(profile))
    .mockResolvedValueOnce(
      Response.json({
        ...profile,
        bio: 'مدرس الفيزياء الحديثة',
        introVideoUrl: null,
        courses: [],
      }),
    );
  vi.stubGlobal('fetch', fetchProfile);

  const first = await readProfile();
  const request = fetchProfile.mock.calls[0]![0] as Request;
  expect(new URL(request.url).pathname).toBe(`/teachers/${teacherId}`);
  expect(request.credentials).toBe('omit');
  expect(request.cache).toBe('no-store');
  expect(first.querySelector('h1')?.textContent).toBe(profile.displayName);
  expect(first.body.textContent).toContain(profile.bio);
  expect(
    first.querySelector(`a[href="${profile.introVideoUrl}"]`),
  ).toBeTruthy();
  expect(
    first.querySelector(`a[href="/courses/${courseId}"]`)?.textContent,
  ).toContain('الكهربية');
  expect(
    first.querySelector(`a[href="/courses/${courseId}#lecture-${lectureId}"]`)
      ?.textContent,
  ).toContain('قانون أوم');

  const next = await readProfile();
  expect(next.body.textContent).toContain('مدرس الفيزياء الحديثة');
  expect(next.body.textContent).not.toContain(profile.bio);
  expect(next.querySelector('a[href^="/courses/"]')).toBeNull();
  expect(next.querySelector(`a[href="${profile.introVideoUrl}"]`)).toBeNull();
});

it('offers a fresh visit to the same profile when the API is temporarily unavailable', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 })),
  );
  const page = await readProfile();
  expect(page.querySelector(`a[href="/teachers/${teacherId}"]`)).toBeTruthy();
});
