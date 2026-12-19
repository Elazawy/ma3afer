import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PublicCourseDetailResponse } from '@ma3afer/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import type { PublicCourseFetchResult } from '@/lib/api/public-courses';

const COURSE_ID = '70000000-0000-4000-8000-000000000001';
const SECTION_ID_1 = '80000000-0000-4000-8000-000000000001';
const LECTURE_ID_1 = '90000000-0000-4000-8000-000000000001';
const LECTURE_ID_2 = '90000000-0000-4000-8000-000000000002';
const LECTURE_ID_3 = '90000000-0000-4000-8000-000000000003';
const ITEM_ID_1 = 'a0000000-0000-4000-8000-000000000001';
const TEACHER_ID = 'b0000000-0000-4000-8000-000000000001';
const OFFERING_ID = '40000000-0000-4000-8000-000000000001';
const SUBJECT_ID = '30000000-0000-4000-8000-000000000001';
const GRADE_ID = '10000000-0000-4000-8000-000000000003';
const TRACK_ID = '20000000-0000-4000-8000-000000000003';

const mockFetchPublicCourse =
  vi.fn<(courseId: string) => Promise<PublicCourseFetchResult>>();
const mockNotFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('next/navigation', () => ({
  notFound: () => mockNotFound(),
}));

vi.mock('@/lib/api/public-courses', async () => {
  const React = await import('react');
  return {
    getCachedPublicCourse: React.cache((courseId: string) =>
      mockFetchPublicCourse(courseId),
    ),
  };
});

function buildSampleCourseDetail(
  includeThirdLecture = false,
): PublicCourseDetailResponse {
  const lectures = [
    {
      id: LECTURE_ID_1,
      sectionId: SECTION_ID_1,
      title: 'مقدمة التيار الكهربي',
      isFree: true,
      pricePiasters: null,
      sortOrder: 1,
      items: [
        {
          id: ITEM_ID_1,
          type: 'VIDEO' as const,
          title: 'شرح التمهيد',
          sortOrder: 1,
          video: { durationSeconds: 420, isReady: true },
          attachment: null,
          quiz: null,
        },
      ],
    },
    {
      id: LECTURE_ID_2,
      sectionId: SECTION_ID_1,
      title: 'قانون أوم للدائرة المغلقة',
      isFree: false,
      pricePiasters: 3500,
      sortOrder: 2,
      items: [],
    },
  ];

  if (includeThirdLecture) {
    lectures.push({
      id: LECTURE_ID_3,
      sectionId: SECTION_ID_1,
      title: 'محاضرة مضافة مباشرة بعد النشر',
      isFree: false,
      pricePiasters: 4000,
      sortOrder: 3,
      items: [],
    });
  }

  return {
    course: {
      id: COURSE_ID,
      title: 'الفيزياء الحديثة — المراجعة الشاملة',
      description: 'شرح كامل لوحدة الفيزياء الحديثة للثانوية العامة.',
      academicYear: '2026/2027',
      publishedAt: '2026-12-15T11:00:00.000Z',
      subjectOffering: {
        id: OFFERING_ID,
        subjectId: SUBJECT_ID,
        gradeId: GRADE_ID,
        trackId: TRACK_ID,
        subject: {
          id: SUBJECT_ID,
          slug: 'physics',
          nameAr: 'الفيزياء',
          sortOrder: 1,
        },
        grade: {
          id: GRADE_ID,
          slug: 'secondary-3',
          nameAr: 'الصف الثالث الثانوي',
          sortOrder: 3,
        },
        track: {
          id: TRACK_ID,
          slug: 'scientific-sciences',
          nameAr: 'علمي علوم',
          system: 'GENERAL_SECONDARY',
          sortOrder: 3,
        },
      },
      teacher: {
        id: TEACHER_ID,
        displayName: 'أستاذ نادر',
        avatarUrl: null,
        hasPublicProfile: true,
      },
    },
    packages: [],
    sections: [
      {
        id: SECTION_ID_1,
        title: 'الوحدة الأولى: الكهربية التيارية',
        sortOrder: 1,
        lectures,
      },
    ],
  };
}

describe('PublicCoursePage (SSR landing page seam)', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    mockFetchPublicCourse.mockReset();
    mockNotFound.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the Package price in EGP and links only included Lectures to the public outline', async () => {
    const detail = buildSampleCourseDetail();
    detail.packages = [
      {
        id: 'c0000000-0000-4000-8000-000000000001',
        name: 'باقة المراجعة',
        pricePiasters: 2025,
        lectureIds: [LECTURE_ID_2],
      },
    ];
    const courses = await vi.importActual<
      typeof import('@/lib/api/public-courses')
    >('@/lib/api/public-courses');
    mockFetchPublicCourse.mockImplementationOnce(courses.fetchPublicCourse);
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json(detail));
    const { default: PublicCoursePage } = await import('./page');
    render(
      await PublicCoursePage({
        params: Promise.resolve({ courseId: COURSE_ID }),
      }),
    );
    const packages = screen.getByRole('region', { name: 'باقات الكورس' });
    expect(packages).toHaveTextContent('باقة المراجعة');
    expect(packages).toHaveTextContent('20.25 ج.م');
    expect(
      within(packages).getByRole('link', { name: 'قانون أوم للدائرة المغلقة' }),
    ).toHaveAttribute('href', '#lecture-' + LECTURE_ID_2);
    expect(packages).not.toHaveTextContent('مقدمة التيار الكهربي');
    expect(packages).not.toHaveTextContent('شرح التمهيد');
  });

  function studentHome(
    detail: PublicCourseDetailResponse,
    phoneVerified = false,
  ) {
    const profileId = '550e8400-e29b-41d4-a716-446655440001';
    const phone = '+201012345678';
    const { grade, track } = detail.course.subjectOffering;
    return {
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'student@example.com',
        displayName: 'يوسف خالد',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
      profile: {
        id: profileId,
        phone,
        phoneVerified,
        fullNameAr: 'يوسف خالد',
        parentPhone: '+201198765432',
        governorate: 'GIZA',
        governorateNameAr: 'الجيزة',
        grade,
        track,
        createdAt: '2026-12-11T10:00:00.000Z',
        updatedAt: '2026-12-11T10:00:00.000Z',
      },
      registeredDevicesCount: 1,
      maxRegisteredDevices: 2,
    };
  }

  it('lists already accessible and new Lectures in RTL, cancels without spending and confirms the full Package price', async () => {
    const detail = buildSampleCourseDetail(true);
    const packageId = 'c0000000-0000-4000-8000-000000000001';
    const lectureIds = [LECTURE_ID_1, LECTURE_ID_2, LECTURE_ID_3];
    detail.packages = [
      { id: packageId, name: 'باقة المراجعة', pricePiasters: 5025, lectureIds },
    ];
    mockFetchPublicCourse.mockResolvedValueOnce({ state: 'ok', data: detail });
    const home = studentHome(detail, true);
    const wallet = {
      balancePiasters: 6000,
      activity: [],
      access: { lectureIds: [LECTURE_ID_2], packageIds: [] },
    };
    const api = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json(home))
      .mockResolvedValueOnce(Response.json(wallet));
    const { default: PublicCoursePage } = await import('./page');
    render(
      await PublicCoursePage({
        params: Promise.resolve({ courseId: COURSE_ID }),
      }),
    );
    const packages = within(
      screen.getByRole('region', { name: 'باقات الكورس' }),
    );
    const review = () =>
      fireEvent.click(
        packages.getByRole('button', { name: 'شراء الباقة باقة المراجعة' }),
      );
    review();
    const overlap = await packages.findByRole('list', {
      name: 'محاضرات متاحة لك بالفعل',
    });
    expect(overlap.closest('[dir]')).toHaveAttribute('dir', 'rtl');
    expect(overlap).toHaveTextContent('قانون أوم للدائرة المغلقة');
    expect(overlap).not.toHaveTextContent('محاضرة مضافة');
    expect(
      packages.getByRole('list', { name: 'محاضرات تضيفها الباقة' }),
    ).toHaveTextContent('محاضرة مضافة');
    expect(
      packages.getByRole('list', { name: 'محاضرات تضيفها الباقة' }),
    ).not.toHaveTextContent('مقدمة التيار الكهربي');
    expect(
      packages.getByRole('list', { name: 'معاينة مجانية' }),
    ).toHaveTextContent('مقدمة التيار الكهربي');
    expect(packages.getByText(/سعر الباقة كاملًا/)).toBeVisible();
    fireEvent.click(packages.getByRole('button', { name: 'إلغاء الشراء' }));
    expect(
      packages.queryByRole('button', { name: /تأكيد الدفع/ }),
    ).not.toBeInTheDocument();
    expect(
      api.mock.calls.every(
        ([request]) => (request as Request).method === 'GET',
      ),
    ).toBe(true);

    api
      .mockResolvedValueOnce(Response.json(home))
      .mockResolvedValueOnce(Response.json(wallet))
      .mockResolvedValueOnce(
        Response.json({
          balancePiasters: 975,
          access: { lectureIds, packageIds: [packageId] },
          activity: [
            {
              transactionId: '550e8400-e29b-41d4-a716-446655440002',
              postedAt: '2026-12-19T10:00:00.000Z',
              descriptionAr: 'باقة المراجعة',
              amountPiasters: -5025,
              purchase: {
                id: '550e8400-e29b-41d4-a716-446655440003',
                status: 'COMPLETED',
                packageId,
                entitlementId: '550e8400-e29b-41d4-a716-446655440004',
              },
            },
          ],
        }),
      );
    review();
    fireEvent.click(
      await packages.findByRole('button', { name: /تأكيد الدفع.*50.25 ج.م/ }),
    );
    expect(await packages.findByText('إيصال الشراء')).toBeVisible();
    expect(
      packages.getByText('لديك صلاحية الوصول إلى هذه الباقة.'),
    ).toBeVisible();
    expect(packages.getByText('9.75')).toBeVisible();
    const purchase = api.mock.calls.at(-1)![0] as Request;
    expect(new URL(purchase.url).pathname).toBe('/student/package-purchases');
    expect(await purchase.json()).toEqual({
      expectedUserId: home.user.id,
      accessEndsOn: '2027-06-30',
      packageId,
      pricePiasters: 5025,
      lectureIds,
      overlapLectureIds: [LECTURE_ID_2],
    });
  });

  it('distinguishes an old receipt from current access through a Package', async () => {
    const detail = buildSampleCourseDetail(true);
    mockFetchPublicCourse.mockResolvedValueOnce({ state: 'ok', data: detail });
    const home = studentHome(detail, true);
    const expired = {
      balancePiasters: 6000,
      activity: [
        {
          transactionId: '550e8400-e29b-41d4-a716-446655440002',
          postedAt: '2026-10-01T10:00:00.000Z',
          descriptionAr: 'قانون أوم للدائرة المغلقة',
          amountPiasters: -3500,
          purchase: {
            id: '550e8400-e29b-41d4-a716-446655440003',
            status: 'COMPLETED',
            lectureId: LECTURE_ID_2,
            entitlementId: '550e8400-e29b-41d4-a716-446655440004',
          },
        },
      ],
    };
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json(home))
      .mockResolvedValueOnce(Response.json(expired))
      .mockResolvedValueOnce(Response.json(home))
      .mockResolvedValueOnce(
        Response.json({
          ...expired,
          access: {
            lectureIds: [LECTURE_ID_3],
            packageIds: ['c0000000-0000-4000-8000-000000000001'],
          },
        }),
      );
    const { default: PublicCoursePage } = await import('./page');
    render(
      await PublicCoursePage({
        params: Promise.resolve({ courseId: COURSE_ID }),
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /شراء المحاضرة قانون أوم/ }),
    );
    expect(await screen.findByText('إيصال الشراء')).toBeVisible();
    expect(
      screen.queryByText(messages.publicCourse.purchase.access),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /شراء المحاضرة محاضرة مضافة/ }),
    );
    expect(
      await screen.findByText(messages.publicCourse.purchase.access),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /تأكيد الدفع/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('إيصال الشراء')).not.toBeInTheDocument();
  });

  it('confirms the displayed price in Arabic, waits for a Verified Phone and shows the Entitlement and receipt', async () => {
    const detail = buildSampleCourseDetail(true);
    mockFetchPublicCourse.mockResolvedValueOnce({ state: 'ok', data: detail });
    const home = studentHome(detail);
    const { id: profileId, phone } = home.profile;
    const transactionId = '550e8400-e29b-41d4-a716-446655440002';
    const receipt = {
      balancePiasters: 1550,
      access: { lectureIds: [LECTURE_ID_2], packageIds: [] },
      activity: [
        {
          transactionId,
          postedAt: '2026-12-19T10:00:00.000Z',
          descriptionAr: 'قانون أوم للدائرة المغلقة',
          amountPiasters: -3500,
          purchase: {
            id: '550e8400-e29b-41d4-a716-446655440003',
            status: 'COMPLETED',
            lectureId: LECTURE_ID_2,
            entitlementId: '550e8400-e29b-41d4-a716-446655440004',
          },
        },
      ],
    };
    const api = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json(home))
      .mockResolvedValueOnce(
        Response.json({ balancePiasters: 5050, activity: [] }),
      )
      .mockResolvedValueOnce(
        Response.json({ profileId, phone, phoneVerified: false }),
      )
      .mockResolvedValueOnce(
        Response.json({ profileId, phone, phoneVerified: true }),
      )
      .mockResolvedValueOnce(Response.json(receipt))
      .mockResolvedValueOnce(Response.json(home))
      .mockResolvedValueOnce(Response.json(receipt));
    const { default: PublicCoursePage } = await import('./page');
    render(
      await PublicCoursePage({
        params: Promise.resolve({ courseId: COURSE_ID }),
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /شراء المحاضرة قانون أوم/ }),
    );
    const confirm = await screen.findByRole('button', {
      name: /تأكيد الدفع.*35 ج.م/,
    });
    expect(screen.getByText('50.50')).toBeVisible();
    fireEvent.click(confirm);
    fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
    fireEvent.change(await screen.findByLabelText('رمز التحقق'), {
      target: { value: '123456' },
    });
    expect(api).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByText('تأكيد ومتابعة'));
    expect(await screen.findByText('إيصال الشراء')).toBeVisible();
    expect(
      screen.getByText('لديك صلاحية الوصول إلى هذه المحاضرة.'),
    ).toBeVisible();
    expect(screen.getByText('15.50')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText(transactionId)).toHaveAttribute('dir', 'ltr');
    expect(
      screen.queryByRole('button', { name: /شراء المحاضرة قانون أوم/ }),
    ).not.toBeInTheDocument();
    const purchase = api.mock.calls[4]![0] as Request;
    expect(purchase).toMatchObject({
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    });
    expect(new URL(purchase.url).pathname).toBe('/student/lecture-purchases');
    expect(await purchase.json()).toEqual({
      lectureId: LECTURE_ID_2,
      expectedUserId: home.user.id,
      accessEndsOn: '2027-06-30',
      pricePiasters: 3500,
    });
    fireEvent.click(
      screen.getByRole('button', { name: /شراء المحاضرة محاضرة مضافة/ }),
    );
    expect(
      await screen.findByRole('button', { name: /تأكيد الدفع.*40 ج.م/ }),
    ).toBeVisible();
    expect(screen.getAllByText('15.50')).toHaveLength(1);
  });

  it('opens only a READY Free Preview on demand and requests fresh authorization after closing', async () => {
    const detail = buildSampleCourseDetail();
    const lectures = detail.sections[0]!.lectures;
    const free = lectures[0]!;
    const paid = lectures[1]!;
    const video = free.items[0]!;
    free.items.push({
      ...video,
      id: 'a0000000-0000-4000-8000-000000000002',
      title: 'الفيديو التالي',
      sortOrder: 2,
      video: { durationSeconds: null, isReady: false },
    });
    paid.items.push({
      ...video,
      id: 'a0000000-0000-4000-8000-000000000003',
      title: 'فيديو مدفوع',
    });
    mockFetchPublicCourse.mockResolvedValueOnce({ state: 'ok', data: detail });
    const embedUrl =
      'https://iframe.mediadelivery.test/embed/12345/abc?token=signed';
    const fetchPlayback = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        Response.json({
          embedUrl,
          expiresAt: '2026-12-15T11:05:00.000Z',
          drmEnabled: true,
        }),
      )
      .mockResolvedValueOnce(Response.json({}, { status: 404 }));
    const { default: PublicCoursePage } = await import('./page');
    render(
      await PublicCoursePage({
        params: Promise.resolve({ courseId: COURSE_ID }),
      }),
    );

    expect(screen.queryByText('فيديو مدفوع')).not.toBeInTheDocument();
    const play = screen.getByRole('button', { name: /شاهد مجانًا/ });
    expect(play).toHaveAccessibleName(/شرح التمهيد/);
    expect(fetchPlayback).not.toHaveBeenCalled();
    expect(screen.queryByTitle(video.title)).not.toBeInTheDocument();

    fireEvent.click(play);
    expect(await screen.findByTitle(video.title)).toHaveAttribute(
      'src',
      embedUrl,
    );
    const request = fetchPlayback.mock.calls[0]![0] as Request;
    expect(request.method).toBe('POST');
    expect(request.credentials).toBe('omit');
    expect(new URL(request.url).pathname).toBe(
      `/courses/${COURSE_ID}/lectures/${LECTURE_ID_1}/items/${ITEM_ID_1}/video/playback`,
    );

    fireEvent.click(screen.getByRole('button', { name: /إغلاق المعاينة/ }));
    expect(screen.queryByTitle(video.title)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /شاهد مجانًا/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      messages.publicCourse.preview.unavailable,
    );
    expect(fetchPlayback).toHaveBeenCalledTimes(2);
    expect(screen.queryByTitle(video.title)).not.toBeInTheDocument();
  });

  it('includes the ordered public Course outline, Free Preview badge, and EGP prices in initial SSR HTML and reflects newly added Lectures immediately', async () => {
    const initialDetail = buildSampleCourseDetail(false);
    mockFetchPublicCourse.mockResolvedValueOnce({
      state: 'ok',
      data: initialDetail,
    });

    const { default: PublicCoursePage } = await import('./page');
    const element = await PublicCoursePage({
      params: Promise.resolve({ courseId: COURSE_ID }),
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain('الفيزياء الحديثة — المراجعة الشاملة');
    expect(html).toContain('أستاذ نادر');
    expect(html).toContain(`href="/teachers/${TEACHER_ID}"`);
    expect(html).toContain(` id="lecture-${LECTURE_ID_1}"`);
    expect(html).toContain('الفيزياء');
    expect(html).toContain('الصف الثالث الثانوي');
    expect(html).toContain('علمي علوم');
    expect(html).toContain('2026/2027');
    expect(html).toContain('الوحدة الأولى: الكهربية التيارية');
    expect(html).toContain('مقدمة التيار الكهربي');
    expect(html).toContain('قانون أوم للدائرة المغلقة');
    expect(html).toContain(messages.publicCourse.freePreviewBadge);
    expect(html).toContain('>35</bdi>');
    expect(html).toContain(messages.publicCourse.currencyUnit);
    expect(html).toContain('شرح التمهيد');
    expect(html.indexOf('مقدمة التيار الكهربي')).toBeLessThan(
      html.indexOf('قانون أوم للدائرة المغلقة'),
    );

    // Subsequent render immediately includes a newly added Lecture
    mockFetchPublicCourse.mockResolvedValueOnce({
      state: 'ok',
      data: buildSampleCourseDetail(true),
    });
    const updatedElement = await PublicCoursePage({
      params: Promise.resolve({ courseId: COURSE_ID }),
    });
    const updatedHtml = renderToStaticMarkup(updatedElement);
    expect(updatedHtml).toContain('محاضرة مضافة مباشرة بعد النشر');
    expect(updatedHtml).toContain('>40</bdi>');
    expect(updatedHtml.indexOf('قانون أوم للدائرة المغلقة')).toBeLessThan(
      updatedHtml.indexOf('محاضرة مضافة مباشرة بعد النشر'),
    );
  });

  it('keeps the Teacher name without a broken link when the profile is unavailable', async () => {
    const detail = buildSampleCourseDetail();
    detail.course.teacher.hasPublicProfile = false;
    mockFetchPublicCourse.mockResolvedValueOnce({ state: 'ok', data: detail });
    const { default: PublicCoursePage } = await import('./page');
    const html = renderToStaticMarkup(
      await PublicCoursePage({
        params: Promise.resolve({ courseId: COURSE_ID }),
      }),
    );
    expect(html).toContain('أستاذ نادر');
    expect(html).not.toContain(`href="/teachers/${TEACHER_ID}"`);
  });

  it('calls notFound() when Course is unpublished, draft, or missing', async () => {
    mockFetchPublicCourse.mockResolvedValueOnce({ state: 'not_found' });

    const { default: PublicCoursePage } = await import('./page');
    await expect(
      PublicCoursePage({ params: Promise.resolve({ courseId: COURSE_ID }) }),
    ).rejects.toMatchObject({ message: 'NEXT_NOT_FOUND' });
    expect(mockNotFound).toHaveBeenCalledTimes(1);
  });

  it('renders graceful Arabic error view on transient API errors and generates Course SEO metadata', async () => {
    mockFetchPublicCourse.mockResolvedValueOnce({ state: 'error' });

    const { default: PublicCoursePage, generateMetadata } =
      await import('./page');
    const errorHtml = renderToStaticMarkup(
      await PublicCoursePage({
        params: Promise.resolve({ courseId: COURSE_ID }),
      }),
    );
    expect(errorHtml).toContain(messages.publicCourse.errorTitle);

    const detail = buildSampleCourseDetail(false);
    mockFetchPublicCourse.mockResolvedValueOnce({ state: 'ok', data: detail });
    const meta = await generateMetadata({
      params: Promise.resolve({ courseId: COURSE_ID }),
    });
    expect(meta.title).toBe(`${detail.course.title} — ${messages.brand.name}`);
    expect(meta.description).toBe(detail.course.description);

    mockFetchPublicCourse.mockResolvedValueOnce({ state: 'not_found' });
    const fallbackMeta = await generateMetadata({
      params: Promise.resolve({ courseId: COURSE_ID }),
    });
    expect(fallbackMeta.title).toBe(
      messages.publicCourse.metadataFallbackTitle,
    );
  });
});
