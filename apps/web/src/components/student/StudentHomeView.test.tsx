import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type { StudentHomeFetchResult } from '@/lib/api/onboarding';
import { StudentHomeView } from './StudentHomeView';

const mockReplace = vi.fn();
const mockFetchStudentHome = vi.fn<() => Promise<StudentHomeFetchResult>>();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/onboarding', () => ({
  fetchStudentHome: () => mockFetchStudentHome(),
}));

describe('StudentHomeView', () => {
  const messages = getMessages('ar');

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    mockReplace.mockReset();
    mockFetchStudentHome.mockReset();
    mockFetchCurrentSession.mockReset();
  });

  it('redirects incomplete Students to /onboarding', async () => {
    mockFetchStudentHome.mockResolvedValueOnce({
      state: 'onboarding_required',
    });

    render(<StudentHomeView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/onboarding');
    });
  });

  it('redirects Teachers away from Student home to /teacher/apply', async () => {
    mockFetchStudentHome.mockResolvedValueOnce({ state: 'forbidden' });
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'teacher@mo3afer.com',
        displayName: 'معلم',
        avatarUrl: null,
        role: 'TEACHER',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });

    render(<StudentHomeView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/teacher/apply');
    });
  });

  function readyStudent(phoneVerified = false) {
    mockFetchStudentHome.mockResolvedValueOnce({
      state: 'ok',
      data: {
        user: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          email: 'student@mo3afer.com',
          displayName: 'يوسف خالد',
          avatarUrl: null,
          role: 'STUDENT',
          onboardingCompleted: true,
          teacherApplicationStatus: null,
        },
        profile: {
          id: '550e8400-e29b-41d4-a716-446655440001',
          fullNameAr: 'يوسف خالد',
          phone: '+201012345678',
          phoneVerified,
          parentPhone: '+201198765432',
          governorate: 'GIZA',
          governorateNameAr: 'الجيزة',
          grade: {
            id: '10000000-0000-4000-8000-000000000003',
            slug: 'secondary-3',
            nameAr: 'الصف الثالث الثانوي',
            sortOrder: 3,
          },
          track: {
            id: '20000000-0000-4000-8000-000000000007',
            slug: 'baccalaureate-medicine-life-sciences',
            nameAr: 'مسار الطب وعلوم الحياة',
            system: 'BACCALAUREATE',
            sortOrder: 4,
          },
          createdAt: '2026-12-11T10:00:00.000Z',
          updatedAt: '2026-12-11T10:00:00.000Z',
        },
        registeredDevicesCount: 1,
        maxRegisteredDevices: 2,
      },
    });
  }

  function stubStudentApi(api: (request: Request) => Promise<Response>) {
    vi.stubGlobal('fetch', (request: Request) =>
      new URL(request.url).pathname === '/student/notifications'
        ? Promise.resolve(Response.json([]))
        : api(request),
    );
  }

  it('retries a failed private inbox read and links the Arabic confirmation to Wallet activity', async () => {
    readyStudent(true);
    let requestCount = 0;
    vi.stubGlobal('fetch', async (request: Request) => {
      if (new URL(request.url).pathname === '/student/wallet')
        return Response.json({ balancePiasters: 12550, activity: [] });
      if (
        new URL(request.url).searchParams.get('expectedUserId') !==
          '550e8400-e29b-41d4-a716-446655440000' ||
        request.credentials !== 'include' ||
        request.cache !== 'no-store' ||
        ++requestCount === 1
      )
        return new Response(null, { status: 503 });
      return Response.json([
        {
          id: '550e8400-e29b-41d4-a716-446655440010',
          messageAr: 'تم شحن محفظتك بمبلغ 125.50 ج.م.',
          createdAt: '2026-12-21T12:00:00.000Z',
          href: '/student#wallet-activity',
          linkLabelAr: 'سجل الحركات',
        },
      ]);
    });
    render(<StudentHomeView messages={messages} />);
    await screen.findByText('تعذّر تحميل الإشعارات.');
    fireEvent.click(
      screen.getByRole('button', { name: messages.workspace.retryCta }),
    );
    const link = await screen.findByRole('link', { name: 'عرض سجل المحفظة' });
    expect(link).toHaveAttribute('href', '/student#wallet-activity');
    const inbox = screen.getByRole('region', { name: 'الإشعارات' });
    expect(inbox).toHaveAttribute('dir', 'rtl');
    expect(inbox).toHaveTextContent('تم شحن محفظتك بمبلغ 125.50 ج.م.');
    expect(document.getElementById('wallet-activity')).toBeVisible();
  });

  it.each([
    ['LECTURE', 'السرعة', 'محاضرة'],
    ['PACKAGE', 'مراجعة الحركة', 'باقة'],
  ])(
    'resumes a %s Content Code after verification and links to the unlocked content in Arabic',
    async (targetType, title, kind) => {
      readyStudent();
      const verification = {
        profileId: '550e8400-e29b-41d4-a716-446655440001',
        phone: '+201012345678',
      };
      const courseId = '550e8400-e29b-41d4-a716-446655440003';
      const targetId = '550e8400-e29b-41d4-a716-446655440004';
      const api = vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ balancePiasters: 0, activity: [] }),
        )
        .mockResolvedValueOnce(
          Response.json({ ...verification, phoneVerified: false }),
        )
        .mockResolvedValueOnce(
          Response.json({ ...verification, phoneVerified: true }),
        )
        .mockResolvedValueOnce(
          Response.json(
            {
              targetType,
              expiresAt: '2027-06-30T21:00:00.000Z',
              title,
              courseId,
              targetId,
            },
            { status: 201 },
          ),
        );
      stubStudentApi(api);
      render(<StudentHomeView messages={messages} />);
      await screen.findByText(messages.studentHome.wallet.empty);
      const code = 'CC-ABCDE-FGHJK-LMNPQ-RSTUV';
      const label = 'كود المحاضرة أو الباقة';
      const input = screen.getByLabelText(label);
      expect(input).toHaveAttribute('dir', 'ltr');
      fireEvent.change(input, { target: { value: code } });
      fireEvent.click(screen.getByText('فعّل الكود'));
      fireEvent.click(screen.getByText('إلغاء'));
      expect(screen.getByLabelText(label)).toHaveValue(code);
      expect(api).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByText('فعّل الكود'));
      fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
      fireEvent.change(await screen.findByLabelText('رمز التحقق'), {
        target: { value: '123456' },
      });
      expect(api).toHaveBeenCalledTimes(2);
      fireEvent.click(screen.getByText('تأكيد ومتابعة'));
      const link = await screen.findByRole('link', { name: 'افتح الكورس' });
      expect(link).toHaveAttribute(
        'href',
        '/courses/' +
          courseId +
          (targetType === 'LECTURE' ? '#lecture-' : '#package-') +
          targetId,
      );
      const result = link.closest('[role="status"]');
      expect(result).toHaveAttribute('dir', 'rtl');
      expect(result?.querySelector('time')).toHaveAttribute(
        'datetime',
        '2027-06-30T21:00:00.000Z',
      );
      expect(result).toHaveTextContent(kind + ' «' + title + '»');
      expect(
        screen.getByText(messages.studentHome.phoneVerifiedBadge),
      ).toBeVisible();
      expect(screen.getByLabelText(label)).toHaveValue('');
      expect(api).toHaveBeenCalledTimes(4);
      const request = api.mock.calls[3]![0] as Request;
      expect(new URL(request.url).pathname).toBe(
        '/student/content-codes/redeem',
      );
      expect(await request.json()).toEqual({
        code,
        expectedUserId: '550e8400-e29b-41d4-a716-446655440000',
      });
    },
  );

  it('explains a previously redeemed code in Arabic and leaves it editable', async () => {
    readyStudent(true);
    stubStudentApi(
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ balancePiasters: 0, activity: [] }),
        )
        .mockResolvedValueOnce(
          Response.json({ code: 'CONTENT_CODE_REDEEMED' }, { status: 409 }),
        ),
    );
    render(<StudentHomeView messages={messages} />);
    await screen.findByText(messages.studentHome.wallet.empty);
    const input = screen.getByLabelText('كود المحاضرة أو الباقة');
    fireEvent.change(input, { target: { value: 'CC-USED' } });
    fireEvent.click(screen.getByText('فعّل الكود'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'استُخدم كود المحتوى من قبل.',
    );
    expect(input).toHaveValue('CC-USED');
    fireEvent.change(input, { target: { value: 'CC-NEW' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders Student profile, unverified phone badge, Baccalaureate track, and devices link', async () => {
    stubStudentApi(async () =>
      Response.json({ balancePiasters: 0, activity: [] }),
    );
    readyStudent();
    render(<StudentHomeView messages={messages} />);

    expect(
      await screen.findByText('مسار الطب وعلوم الحياة'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.studentHome.phoneUnverifiedBadge),
    ).toBeInTheDocument();
    expect(screen.getByText('+201012345678')).toHaveAttribute('dir', 'ltr');
    expect(
      await screen.findByText(messages.studentHome.wallet.empty),
    ).toBeVisible();
    expect(
      screen.getByRole('link', {
        name: messages.studentHome.manageDevicesCta,
      }),
    ).toHaveAttribute('href', '/settings/devices');
  });
});
