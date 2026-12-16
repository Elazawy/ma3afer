import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import CatalogPage from './page';

const grade = {
  id: '10000000-0000-4000-8000-000000000003',
  nameAr: 'الصف الثالث الثانوي',
  slug: 'third',
  sortOrder: 3,
};
const track = {
  id: '20000000-0000-4000-8000-000000000003',
  nameAr: 'علمي علوم',
  slug: 'sciences',
  sortOrder: 1,
  system: 'GENERAL_SECONDARY',
};
const subject = {
  id: '30000000-0000-4000-8000-000000000001',
  nameAr: 'الفيزياء',
  slug: 'physics',
  sortOrder: 1,
};
const teacher = {
  id: '40000000-0000-4000-8000-000000000001',
  displayName: 'أستاذ نادر',
};
const course = {
  id: '50000000-0000-4000-8000-000000000001',
  title: 'الكهربية',
  academicYear: '2026/2027',
  teacher,
  grade: grade.nameAr,
  track: track.nameAr,
  subject: subject.nameAr,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

async function visit(path = '/catalog') {
  const searchParams = Object.fromEntries(
    new URL(path, 'https://example.org').searchParams,
  );
  const page = await CatalogPage({
    searchParams: Promise.resolve(searchParams),
  });
  const doc = new DOMParser().parseFromString(
    renderToStaticMarkup(page),
    'text/html',
  );
  return {
    doc,
    link(text: string) {
      const href = Array.from(doc.links)
        .find((a) => a.textContent?.includes(text))
        ?.getAttribute('href');
      if (!href) throw new Error('Missing link for ' + text);
      return href;
    },
  };
}

it('follows Grade, Track and Subject links to matching Teachers and Courses in signed-out HTML', async () => {
  const requests: Request[] = [];
  vi.stubGlobal('fetch', async (req: Request) => {
    requests.push(req);
    const { pathname, searchParams } = new URL(req.url);
    if (pathname === '/catalog/grades')
      return Response.json({ grades: [{ ...grade, tracks: [track] }] });
    if (pathname === `/catalog/grades/${grade.id}/tracks/${track.id}/subjects`)
      return Response.json({ grade, track, subjects: [subject] });
    if (
      pathname === '/courses' &&
      searchParams.get('gradeId') === grade.id &&
      searchParams.get('trackId') === track.id &&
      searchParams.get('subjectId') === subject.id
    )
      return Response.json({ teachers: [], courses: [course] });
    return new Response(null, { status: 404 });
  });
  const start = await visit();
  const tracks = await visit(start.link(grade.nameAr));
  const subjects = await visit(tracks.link(track.nameAr));
  const results = await visit(subjects.link(subject.nameAr));
  expect(results.link(teacher.displayName)).toBe('/teachers/' + teacher.id);
  expect(results.link(course.title)).toBe('/courses/' + course.id);
  for (const req of requests) {
    expect(req.credentials).toBe('omit');
    expect(req.cache).toBe('no-store');
  }
});

it('renders direct search hits and the empty state in the initial HTML', async () => {
  vi.stubGlobal('fetch', async (req: Request) => {
    const url = new URL(req.url);
    if (url.pathname !== '/courses') return new Response(null, { status: 404 });
    return Response.json({
      teachers: url.searchParams.get('q') === 'نادر' ? [teacher] : [],
      courses: url.searchParams.get('q') === 'نادر' ? [course] : [],
    });
  });
  const results = await visit('/catalog?q=نادر');
  expect(
    results.doc
      .querySelector('form[action="/catalog"] input[name="q"]')
      ?.getAttribute('value'),
  ).toBe('نادر');
  expect(results.link(teacher.displayName)).toBe('/teachers/' + teacher.id);
  expect(results.link(course.title)).toBe('/courses/' + course.id);
  const empty = await visit('/catalog?q=أحياء');
  expect(empty.doc.body.textContent).toContain('لا توجد نتائج مطابقة');
  expect(empty.doc.querySelector('a[href^="/courses/"]')).toBeNull();
});

it('offers a retry of the same signed-out search when the API is unavailable', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
  const { doc } = await visit('/catalog?q=نادر');
  const href = doc.querySelector('[role="alert"] a')?.getAttribute('href');
  expect(href).toBe('/catalog?q=' + encodeURIComponent('نادر'));
});

it('links to a public Teacher even if the Teacher has no published Courses', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ teachers: [teacher], courses: [] }),
  );
  const result = await visit('/catalog?q=نادر');
  expect(result.link(teacher.displayName)).toBe('/teachers/' + teacher.id);
  expect(result.doc.querySelector('a[href^="/courses/"]')).toBeNull();
});
