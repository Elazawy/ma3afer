import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COURSE_ERROR_CODES,
  getSuggestedAcademicYears,
  type PermittedSubjectOfferingItem,
  type TeacherCourse,
  type TeacherDashboardResponse,
} from '@ma3afer/shared';
import { emptyTeacherEarnings } from '@/lib/api/teacher-dashboard.fixtures';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type {
  TeacherCourseMutationApiResult,
  TeacherCoursesFetchResult,
} from '@/lib/api/teacher-courses';
import type { TeacherDashboardFetchResult } from '@/lib/api/teacher-dashboard';
import { TeacherDashboardView } from './TeacherDashboardView';

const mockReplace = vi.fn();
const mockFetchTeacherDashboard =
  vi.fn<() => Promise<TeacherDashboardFetchResult>>();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();
const mockFetchTeacherCourses =
  vi.fn<() => Promise<TeacherCoursesFetchResult>>();
const mockCreateTeacherCourseDraft =
  vi.fn<(payload: unknown) => Promise<TeacherCourseMutationApiResult>>();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/teacher-dashboard', () => ({
  fetchTeacherDashboard: () => mockFetchTeacherDashboard(),
}));

vi.mock('@/lib/api/teacher-courses', () => ({
  fetchTeacherCourses: () => mockFetchTeacherCourses(),
  createTeacherCourseDraft: (payload: unknown) =>
    mockCreateTeacherCourseDraft(payload),
}));

const PHYSICS_OFFERING: PermittedSubjectOfferingItem = {
  id: '40000000-0000-4000-8000-000000000001',
  subjectId: '30000000-0000-4000-8000-000000000001',
  gradeId: '10000000-0000-4000-8000-000000000003',
  trackId: '20000000-0000-4000-8000-000000000003',
  subject: {
    id: '30000000-0000-4000-8000-000000000001',
    slug: 'physics',
    nameAr: 'الفيزياء',
    sortOrder: 1,
  },
  grade: {
    id: '10000000-0000-4000-8000-000000000003',
    slug: 'secondary-3',
    nameAr: 'الصف الثالث الثانوي',
    sortOrder: 3,
  },
  track: {
    id: '20000000-0000-4000-8000-000000000003',
    slug: 'scientific-sciences',
    nameAr: 'علمي علوم',
    system: 'GENERAL_SECONDARY',
    sortOrder: 3,
  },
};

const EXISTING_COURSE: TeacherCourse = {
  id: '70000000-0000-4000-8000-000000000001',
  title: 'فيزياء الكهربية — المسودة الأولى',
  description: 'مقدمة في التيار الكهربي وقانون أوم.',
  academicYear: '2026/2027',
  status: 'DRAFT',
  subjectOfferingId: PHYSICS_OFFERING.id,
  subjectOffering: PHYSICS_OFFERING,
  submittedAt: null,
  reviewedAt: null,
  rejectionReason: null,
  adminApprovedAt: null,
  publishedAt: null,
  unpublishedAt: null,
  unpublishedByRole: null,
  unpublishReason: null,
  createdAt: '2026-12-13T18:00:00.000Z',
  updatedAt: '2026-12-13T18:00:00.000Z',
};

const sampleDashboard: TeacherDashboardResponse = {
  user: {
    id: '550e8400-e29b-41d4-a716-446655440010',
    email: 'teacher@mo3afer.com',
    displayName: 'أستاذ حسن',
    avatarUrl: null,
    role: 'TEACHER',
    onboardingCompleted: true,
    teacherApplicationStatus: 'APPROVED',
  },
  application: {
    id: '550e8400-e29b-41d4-a716-446655440077',
    status: 'APPROVED',
    phone: '+201055556666',
    phoneVerified: true,
    phoneVerifiedAt: '2026-12-12T12:00:00.000Z',
    yearsOfExperience: 10,
    approvedAt: '2026-12-12T12:00:00.000Z',
  },
  profile: { bio: null, introVideoUrl: null },
  earnings: emptyTeacherEarnings,
  permissions: [
    {
      id: '60000000-0000-4000-8000-000000000001',
      subjectId: '30000000-0000-4000-8000-000000000001',
      gradeId: '10000000-0000-4000-8000-000000000003',
      subject: {
        id: '30000000-0000-4000-8000-000000000001',
        slug: 'physics',
        nameAr: 'الفيزياء',
        sortOrder: 1,
      },
      grade: {
        id: '10000000-0000-4000-8000-000000000003',
        slug: 'secondary-3',
        nameAr: 'الصف الثالث الثانوي',
        sortOrder: 3,
      },
      grantedAt: '2026-12-12T12:00:00.000Z',
    },
  ],
};

describe('TeacherDashboardView', () => {
  const messages = getMessages('ar');

  afterEach(() => vi.unstubAllGlobals());

  beforeEach(() => {
    vi.stubGlobal('fetch', async () => Response.json([]));
    vi.clearAllMocks();
    mockFetchTeacherCourses.mockResolvedValue({
      state: 'ok',
      data: {
        courses: [],
        permittedOfferings: [PHYSICS_OFFERING],
        approvedCoursesCount: 0,
      },
    });
  });

  it('shows four zero balances and an empty Arabic Wallet history for a new Teacher', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: sampleDashboard,
    });
    render(<TeacherDashboardView messages={messages} />);

    const panel = await screen.findByRole('region', {
      name: 'المبيعات والأرباح',
    });
    expect(panel).toHaveAttribute('dir', 'rtl');
    expect(within(panel).getAllByText('0 ج.م')).toHaveLength(4);
    expect(panel).toHaveTextContent('لا توجد مبيعات عبر المحفظة حتى الآن.');
  });

  it('explains why monthly payout is unavailable before configuration and below the minimum', async () => {
    mockFetchTeacherDashboard
      .mockResolvedValueOnce({ state: 'ok', data: sampleDashboard })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          ...sampleDashboard,
          earnings: {
            ...emptyTeacherEarnings,
            minimumPayoutPiasters: 500,
            pendingPiasters: 9000,
            availablePiasters: 499,
            spendablePiasters: 499,
          },
        },
      });
    const first = render(<TeacherDashboardView messages={messages} />);
    expect(
      await screen.findByText('لم تحدد الإدارة الحد الأدنى للسحب بعد.'),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'مراجعة طلب السحب' }),
    ).toBeNull();
    first.unmount();
    render(<TeacherDashboardView messages={messages} />);
    const panel = await screen.findByRole('region', {
      name: 'سحب الأرباح الشهري',
    });
    expect(panel).toHaveAttribute('dir', 'rtl');
    expect(panel).toHaveTextContent('المبلغ المتاح للسحب أقل من الحد الأدنى.');
    expect(panel).toHaveTextContent('4.99 ج.م');
    expect(panel).toHaveTextContent('5 ج.م');
    expect(
      screen.queryByRole('button', { name: 'مراجعة طلب السحب' }),
    ).toBeNull();
  });

  it('confirms the chosen amount and method, retries a lost response and shows one requested payout', async () => {
    const receipt = {
      id: '550e8400-e29b-41d4-a716-446655440012',
      status: 'REQUESTED',
      amountPiasters: 505,
      method: 'MOBILE_WALLET',
      submittedAt: '2026-12-22T09:00:00.000Z',
    } as const;
    const earnings = {
      ...emptyTeacherEarnings,
      minimumPayoutPiasters: 505,
      availablePiasters: 1500,
      spendablePiasters: 1500,
    };
    mockFetchTeacherDashboard
      .mockResolvedValueOnce({
        state: 'ok',
        data: { ...sampleDashboard, earnings },
      })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          ...sampleDashboard,
          earnings: {
            ...earnings,
            requestedPiasters: 505,
            spendablePiasters: 995,
            payoutRequests: [receipt],
          },
        },
      });
    const submissions: unknown[] = [];
    vi.stubGlobal('fetch', async (req: Request) => {
      if (new URL(req.url).pathname !== '/teacher/payout-requests')
        return Response.json([]);
      submissions.push(await req.json());
      if (submissions.length === 1) throw new TypeError('lost response');
      return Response.json(receipt, { status: 201 });
    });
    render(<TeacherDashboardView messages={messages} />);
    const amount = await screen.findByLabelText('مبلغ السحب بالجنيه');
    fireEvent.change(amount, { target: { value: '١٥٫٠١' } });
    fireEvent.change(screen.getByLabelText('طريقة استلام الأرباح'), {
      target: { value: 'MOBILE_WALLET' },
    });
    const review = screen.getByRole('button', { name: 'مراجعة طلب السحب' });
    fireEvent.click(review);
    expect(screen.getByRole('alert')).toHaveTextContent('اختر مبلغًا');
    fireEvent.change(amount, { target: { value: '٥٫٠٥' } });
    fireEvent.click(review);
    expect(submissions).toHaveLength(0);
    const confirm = screen.getByRole('button', { name: 'تأكيد طلب السحب' });
    fireEvent.click(confirm);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'أعد تأكيد الطلب نفسه',
    );
    fireEvent.click(confirm);
    const history = await screen.findByRole('list', {
      name: 'سجل طلبات السحب',
    });
    expect(within(history).getAllByRole('listitem')).toHaveLength(1);
    expect(history).toHaveTextContent(/5.05 ج.م.*محفظة إلكترونية.*قيد الطلب/);
    expect(submissions).toEqual([
      expect.objectContaining({
        amountPiasters: 505,
        method: 'MOBILE_WALLET',
        requestId: expect.any(String),
      }),
      submissions[0],
    ]);
    expect(screen.getByText('9.95 ج.م')).toBeVisible();
  });

  it('keeps a batch retry intact and suspends the old quote if the dashboard fails to refresh after a payout', async () => {
    const earnings = {
      ...emptyTeacherEarnings,
      minimumPayoutPiasters: 500,
      availablePiasters: 2000,
      spendablePiasters: 2000,
    };
    const receipt = {
      id: '550e8400-e29b-41d4-a716-446655440012',
      status: 'REQUESTED',
      amountPiasters: 1200,
      method: 'BANK_TRANSFER',
      submittedAt: '2026-12-22T09:00:00.000Z',
    } as const;
    mockFetchTeacherDashboard
      .mockResolvedValueOnce({
        state: 'ok',
        data: { ...sampleDashboard, earnings },
      })
      .mockResolvedValueOnce({ state: 'error' })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          ...sampleDashboard,
          earnings: {
            ...earnings,
            requestedPiasters: 1200,
            spendablePiasters: 800,
            payoutRequests: [receipt],
          },
        },
      });
    const target = {
      targetId: '70000000-0000-4000-8000-000000000001',
      targetType: 'LECTURE',
      pricePiasters: 3005,
      title: 'السرعة',
      courseTitle: 'الفيزياء',
    };
    const batches: unknown[] = [];
    vi.stubGlobal('fetch', async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/teacher/payout-requests')
        return Response.json(receipt, { status: 201 });
      if (path !== '/teacher/content-code-batches') return Response.json([]);
      if (req.method === 'GET')
        return Response.json({
          targets: [target],
          batches: [],
          availablePiasters: 2000,
          commissionRateBps: 1000,
        });
      batches.push(await req.json());
      throw new TypeError('lost response');
    });
    render(<TeacherDashboardView messages={messages} />);
    const click = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name }));
    const change = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    const codes = within(
      await screen.findByRole('region', { name: 'أكواد المحتوى' }),
    );
    click('إدارة الأكواد');
    const option = await codes.findByRole<HTMLOptionElement>('option', {
      name: /السرعة/,
    });
    change('المحاضرة أو الباقة', option.value);
    change('عدد الأكواد', '3');
    change('آخر يوم لتفعيل الكود', '2099-01-01');
    click('مراجعة العمولة');
    click('تأكيد الإصدار والخصم');
    await codes.findByRole('alert');
    change('مبلغ السحب بالجنيه', '12');
    change('طريقة استلام الأرباح', 'BANK_TRANSFER');
    click('مراجعة طلب السحب');
    click('تأكيد طلب السحب');
    await screen.findByText(/تعذر تحديث الأرباح/);
    expect(codes.queryByText('20 ج.م')).toBeNull();
    expect(
      codes.getByRole('button', { name: 'تأكيد الإصدار والخصم' }),
    ).toBeDisabled();
    click('إعادة المحاولة');
    expect(await codes.findByText('8 ج.م')).toBeVisible();
    click('تأكيد الإصدار والخصم');
    await waitFor(() => expect(batches).toHaveLength(2));
    expect(batches[1]).toEqual(batches[0]);
  });

  it('separates paid withdrawals and batch deductions and shows the recorded EGP split per Wallet sale', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: {
        ...sampleDashboard,
        earnings: {
          pendingPiasters: 3604,
          availablePiasters: 869,
          withdrawnPiasters: 1234,
          minimumPayoutPiasters: null,
          requestedPiasters: 0,
          spendablePiasters: 869,
          payoutRequests: [],
          batchDeductionsPiasters: 601,
          sales: [
            {
              id: '550e8400-e29b-41d4-a716-446655440011',
              targetId: '550e8400-e29b-41d4-a716-446655440012',
              status: 'REFUNDED',
              targetType: 'PACKAGE',
              title: 'باقة الحركة',
              courseTitle: 'الفيزياء',
              postedAt: '2026-12-21T09:00:00.000Z',
              pricePiasters: 4005,
              commissionRateBps: 1000,
              commissionPiasters: 401,
              earningPiasters: 3604,
            },
            {
              id: '550e8400-e29b-41d4-a716-446655440013',
              targetId: '550e8400-e29b-41d4-a716-446655440014',
              status: 'COMPLETED',
              targetType: 'LECTURE',
              title: 'السرعة',
              courseTitle: 'الفيزياء',
              postedAt: '2026-12-09T09:00:00.000Z',
              pricePiasters: 3005,
              commissionRateBps: 1000,
              commissionPiasters: 301,
              earningPiasters: 2704,
            },
          ],
        },
      },
    });
    render(<TeacherDashboardView messages={messages} />);

    const panel = await screen.findByRole('region', {
      name: 'المبيعات والأرباح',
    });
    expect(panel).toHaveTextContent(/أرباح متاحة\s*8.69 ج.م/);
    expect(panel).toHaveTextContent(/أرباح معلّقة\s*36.04 ج.م/);
    expect(panel).toHaveTextContent(/أرباح مسحوبة\s*12.34 ج.م/);
    expect(panel).toHaveTextContent(/خصم دفعات الأكواد\s*6.01 ج.م/);
    const [pkg, lecture] = within(panel).getAllByRole('listitem');
    expect(pkg).toHaveTextContent('باقة الحركة');
    expect(pkg).toHaveTextContent('تم ردّ المبلغ إلى المحفظة');
    expect(pkg).toHaveTextContent(/المبلغ المدفوع\s*40.05 ج.م/);
    expect(pkg).toHaveTextContent(/عمولة المنصة.*4.01 ج.م/);
    expect(pkg).toHaveTextContent(/صافي الربح\s*36.04 ج.م/);
    expect(lecture).toHaveTextContent(/محاضرة.*السرعة/);
    expect(lecture).toHaveTextContent(/30.05 ج.م.*3.01 ج.م.*27.04 ج.م/);
  });

  it('retries a failed Earnings refresh without losing the issued codes', async () => {
    const data = {
      ...sampleDashboard,
      earnings: {
        ...sampleDashboard.earnings,
        availablePiasters: 2704,
        spendablePiasters: 2704,
      },
    };
    mockFetchTeacherDashboard
      .mockResolvedValueOnce({ state: 'ok', data })
      .mockResolvedValueOnce({ state: 'error' })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          ...data,
          earnings: {
            ...data.earnings,
            availablePiasters: 2403,
            spendablePiasters: 2403,
            batchDeductionsPiasters: 301,
          },
        },
      });
    const target = {
      targetId: '70000000-0000-4000-8000-000000000001',
      targetType: 'LECTURE',
      pricePiasters: 3005,
      title: 'السرعة',
    };
    vi.stubGlobal('fetch', async (request: Request) => {
      if (new URL(request.url).pathname !== '/teacher/content-code-batches')
        return Response.json([]);
      return request.method === 'GET'
        ? Response.json({
            targets: [{ ...target, courseTitle: 'الفيزياء' }],
            batches: [],
            availablePiasters: 2704,
            commissionRateBps: 1000,
          })
        : Response.json(
            {
              ...target,
              id: '70000000-0000-4000-8000-000000000002',
              createdAt: '2026-12-22T10:00:00.000Z',
              quantity: 1,
              expiresOn: '2099-01-01',
              commissionRateBps: 1000,
              commissionPiasters: 301,
              codes: [{ code: 'CC-AAAAA-BBBBB-CCCCC-DDDDD', status: 'ACTIVE' }],
            },
            { status: 201 },
          );
    });
    render(<TeacherDashboardView messages={messages} />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'إدارة الأكواد' }),
    );
    const option = await screen.findByRole<HTMLOptionElement>('option', {
      name: /السرعة/,
    });
    fireEvent.change(screen.getByLabelText('المحاضرة أو الباقة'), {
      target: { value: option.value },
    });
    fireEvent.change(screen.getByLabelText('عدد الأكواد'), {
      target: { value: '1' },
    });
    fireEvent.change(screen.getByLabelText('آخر يوم لتفعيل الكود'), {
      target: { value: '2099-01-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'مراجعة العمولة' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'تأكيد الإصدار والخصم' }),
    );

    const panel = within(
      screen.getByRole('region', { name: 'المبيعات والأرباح' }),
    );
    expect(await panel.findByRole('alert')).toHaveTextContent(
      'تعذر تحديث الأرباح',
    );
    expect(panel.queryByText('27.04 ج.م')).toBeNull();
    fireEvent.click(panel.getByRole('button', { name: 'إعادة المحاولة' }));
    expect(await panel.findByText('24.03 ج.م')).toBeVisible();
    expect(panel.getByText('3.01 ج.م')).toBeVisible();
    expect(screen.getByText('CC-AAAAA-BBBBB-CCCCC-DDDDD')).toBeVisible();
  });

  it('renders approved Teacher profile, manually verified phone badge, and granted Teaching Permissions', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: sampleDashboard,
    });

    render(<TeacherDashboardView messages={messages} />);

    expect(await screen.findByText('أستاذ حسن')).toBeInTheDocument();
    expect(screen.getByText('+201055556666')).toHaveAttribute('dir', 'ltr');
    expect(
      screen.getByText(messages.teacherDashboard.phoneVerifiedBadge),
    ).toBeInTheDocument();
    expect(screen.getByText('الفيزياء')).toBeInTheDocument();
    expect(screen.getByText('الصف الثالث الثانوي')).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherDashboard.badge),
    ).toBeInTheDocument();
  });

  it('redirects pending or rejected Teachers back to /teacher/apply on direct dashboard access', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'approval_required',
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'approval_required',
    });

    render(<TeacherDashboardView messages={messages} />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/teacher/apply');
    });
  });

  it('redirects Students/Admins to their home route and retries cleanly on transient errors', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({ state: 'forbidden' });
    mockFetchTeacherCourses.mockResolvedValueOnce({ state: 'forbidden' });
    mockFetchCurrentSession.mockResolvedValueOnce({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440001',
        email: 'student@mo3afer.com',
        displayName: 'طالب',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });

    const { unmount } = render(<TeacherDashboardView messages={messages} />);
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/student');
    });
    unmount();

    mockFetchTeacherDashboard
      .mockResolvedValueOnce({ state: 'error' })
      .mockResolvedValueOnce({ state: 'ok', data: sampleDashboard });
    mockFetchTeacherCourses
      .mockResolvedValueOnce({ state: 'error' })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          courses: [],
          permittedOfferings: [PHYSICS_OFFERING],
          approvedCoursesCount: 0,
        },
      });

    render(<TeacherDashboardView messages={messages} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      messages.teacherDashboard.loadError,
    );
    fireEvent.click(
      screen.getByRole('button', { name: messages.workspace.retryCta }),
    );
    expect(await screen.findByText('الفيزياء')).toBeInTheDocument();
  });

  it('reflects post-approval permission additions, selective revocations, and empty state on subsequent dashboard reads', async () => {
    const addedPermission = {
      id: '60000000-0000-4000-8000-000000000002',
      subjectId: '30000000-0000-4000-8000-000000000002',
      gradeId: '10000000-0000-4000-8000-000000000002',
      subject: {
        id: '30000000-0000-4000-8000-000000000002',
        slug: 'chemistry',
        nameAr: 'الكيمياء',
        sortOrder: 2,
      },
      grade: {
        id: '10000000-0000-4000-8000-000000000002',
        slug: 'secondary-2',
        nameAr: 'الصف الثاني الثانوي',
        sortOrder: 2,
      },
      grantedAt: '2026-12-12T14:00:00.000Z',
    };

    // Read 1: initial Physics + newly granted Chemistry
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: {
        ...sampleDashboard,
        permissions: [...sampleDashboard.permissions, addedPermission],
      },
    });
    const firstRender = render(<TeacherDashboardView messages={messages} />);
    expect(await screen.findByText('الفيزياء')).toBeInTheDocument();
    expect(screen.getByText('الكيمياء')).toBeInTheDocument();
    expect(screen.getByText('الصف الثاني الثانوي')).toBeInTheDocument();
    firstRender.unmount();

    // Read 2: Physics revoked -> Chemistry remains visible while Physics is absent
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: {
        ...sampleDashboard,
        permissions: [addedPermission],
      },
    });
    const secondRender = render(<TeacherDashboardView messages={messages} />);
    expect(await screen.findByText('الكيمياء')).toBeInTheDocument();
    expect(screen.queryByText('الفيزياء')).not.toBeInTheDocument();
    secondRender.unmount();

    // Read 3: All permissions revoked -> renders empty state and count 0
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: {
        ...sampleDashboard,
        permissions: [],
      },
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'ok',
      data: {
        courses: [],
        permittedOfferings: [],
        approvedCoursesCount: 0,
      },
    });
    render(<TeacherDashboardView messages={messages} />);
    expect(
      await screen.findByText(messages.teacherDashboard.emptyPermissions),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherCourses.noPermittedOfferingsTitle),
    ).toBeInTheDocument();
  });

  it('displays saved Course drafts with Academic Year and edit link, and creates a new draft from permitted offerings', async () => {
    const suggestedYears = getSuggestedAcademicYears();
    const targetYear = suggestedYears[1] ?? suggestedYears[0]!;
    const createdCourse: TeacherCourse = {
      ...EXISTING_COURSE,
      id: '70000000-0000-4000-8000-000000000002',
      title: 'مراجعة الفيزياء النهائية',
      description: 'مراجعة شاملة قبل الامتحان.',
      academicYear: targetYear,
    };

    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: sampleDashboard,
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'ok',
      data: {
        courses: [EXISTING_COURSE],
        permittedOfferings: [PHYSICS_OFFERING],
        approvedCoursesCount: 0,
      },
    });
    mockCreateTeacherCourseDraft.mockResolvedValueOnce({
      ok: true,
      data: { course: createdCourse },
    });

    render(<TeacherDashboardView messages={messages} />);

    expect(
      await screen.findByText('فيزياء الكهربية — المسودة الأولى'),
    ).toBeInTheDocument();
    expect(screen.getByText('2026/2027')).toHaveAttribute('dir', 'ltr');
    const existingEditLink = screen.getByRole('link', {
      name: messages.teacherCourses.openForEditCta,
    });
    expect(existingEditLink).toHaveAttribute(
      'href',
      `/teacher/courses/${EXISTING_COURSE.id}`,
    );

    // Open create form
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherCourses.openCreateFormCta,
      }),
    );

    const offeringSelect = screen.getByLabelText(
      messages.teacherCourses.offeringLabel,
    );
    const yearSelect = screen.getByLabelText(
      messages.teacherCourses.academicYearLabel,
    );
    const titleInput = screen.getByLabelText(
      messages.teacherCourses.titleLabel,
    );
    const descriptionInput = screen.getByLabelText(
      messages.teacherCourses.descriptionLabel,
    );

    // Explicit empty offering placeholder choice stays empty and triggers localized i18n error
    fireEvent.change(offeringSelect, { target: { value: '' } });
    expect((offeringSelect as HTMLSelectElement).value).toBe('');
    fireEvent.change(titleInput, { target: { value: 'أب' } });

    // Invalid offering + short title are caught client-side before sending API request
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherCourses.createSubmitCta,
      }),
    );
    expect(mockCreateTeacherCourseDraft).not.toHaveBeenCalled();
    expect(offeringSelect).toHaveAttribute('aria-invalid', 'true');
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
    expect(
      screen.getByText(messages.teacherCourses.errors.invalidTitle),
    ).toBeInTheDocument();

    // Restore valid offering, fill valid title & description, and submit
    fireEvent.change(offeringSelect, {
      target: { value: PHYSICS_OFFERING.id },
    });
    fireEvent.change(yearSelect, { target: { value: targetYear } });
    fireEvent.change(titleInput, {
      target: { value: 'مراجعة الفيزياء النهائية' },
    });
    fireEvent.change(descriptionInput, {
      target: { value: 'مراجعة شاملة قبل الامتحان.' },
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherCourses.createSubmitCta,
      }),
    );

    await waitFor(() => {
      expect(mockCreateTeacherCourseDraft).toHaveBeenCalledWith({
        subjectOfferingId: PHYSICS_OFFERING.id,
        academicYear: targetYear,
        title: 'مراجعة الفيزياء النهائية',
        description: 'مراجعة شاملة قبل الامتحان.',
      });
    });

    expect(
      await screen.findByText('مراجعة الفيزياء النهائية'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherCourses.notices.createdSuccess),
    ).toBeInTheDocument();
    const openCreatedLink = screen.getByRole('link', {
      name: messages.teacherCourses.openCreatedCourseCta,
    });
    expect(openCreatedLink).toHaveAttribute(
      'href',
      `/teacher/courses/${createdCourse.id}`,
    );
  });

  it('surfaces permission error feedback when creating a Course draft fails authorization on submit', async () => {
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: sampleDashboard,
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'ok',
      data: {
        courses: [],
        permittedOfferings: [PHYSICS_OFFERING],
        approvedCoursesCount: 0,
      },
    });
    mockCreateTeacherCourseDraft.mockResolvedValueOnce({
      ok: false,
      status: 403,
      code: COURSE_ERROR_CODES.TEACHING_PERMISSION_REQUIRED,
      message: 'لا تمتلك صلاحية تدريس معتمدة لهذه المادة وهذا الصف الدراسي.',
    });

    render(<TeacherDashboardView messages={messages} />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: messages.teacherCourses.openCreateFormCta,
      }),
    );
    fireEvent.change(
      screen.getByLabelText(messages.teacherCourses.titleLabel),
      { target: { value: 'كورس فيزياء حديثة' } },
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.teacherCourses.createSubmitCta,
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      messages.teacherCourses.errors.permissionRequired,
    );
  });

  it('displays approval progress and the public page link for a PUBLISHED course', async () => {
    const publishedCourse: TeacherCourse = {
      ...EXISTING_COURSE,
      status: 'PUBLISHED',
      submittedAt: '2026-12-13T18:30:00.000Z',
      reviewedAt: '2026-12-13T19:00:00.000Z',
      adminApprovedAt: '2026-12-13T19:00:00.000Z',
      publishedAt: '2026-12-13T19:00:00.000Z',
    };
    mockFetchTeacherDashboard.mockResolvedValueOnce({
      state: 'ok',
      data: sampleDashboard,
    });
    mockFetchTeacherCourses.mockResolvedValueOnce({
      state: 'ok',
      data: {
        courses: [publishedCourse],
        permittedOfferings: [PHYSICS_OFFERING],
        approvedCoursesCount: 0,
      },
    });

    render(<TeacherDashboardView messages={messages} />);

    expect(await screen.findByText(publishedCourse.title)).toBeInTheDocument();
    expect(
      screen.getByText(messages.teacherCourses.moderation.progressLabel, {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/0\s*\/\s*3/)).toBeInTheDocument();
    const publicLink = screen.getByRole('link', {
      name: messages.teacherCourses.moderation.viewPublicPageCta,
    });
    expect(publicLink).toHaveAttribute(
      'href',
      `/courses/${publishedCourse.id}`,
    );
  });
});
