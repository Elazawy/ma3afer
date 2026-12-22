import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AdminShellView } from '@/components/admin/AdminShellView';
import { emptyTeacherEarnings } from '@/lib/api/teacher-dashboard.fixtures';
import { getMessages } from '@/i18n';
import { TeacherApplyView } from './TeacherApplyView';
import { TeacherDashboardView } from './TeacherDashboardView';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const messages = getMessages('ar');
const user = {
  id: '550e8400-e29b-41d4-a716-446655440010',
  email: 'teacher@mo3afer.com',
  displayName: 'أستاذ محمود حسن',
  avatarUrl: null,
  role: 'TEACHER',
  onboardingCompleted: true,
  teacherApplicationStatus: 'APPROVED',
};
const date = '2026-12-12T12:00:00.000Z';
const approval = {
  id: '550e8400-e29b-41d4-a716-446655440011',
  messageAr: 'تم قبول طلب انضمامك كمعلم في معافر.',
  href: '/teacher',
  linkLabelAr: 'فتح لوحة تحكم المعلم',
  createdAt: date,
};
const application = {
  id: '550e8400-e29b-41d4-a716-446655440077',
  phone: '+201012345678',
  yearsOfExperience: 5,
  sampleVideoUrl: null,
  nationalIdDocument: null,
  requestedSelections: [],
  phoneVerified: false,
  phoneVerifiedAt: null,
  submittedAt: date,
  reviewedAt: null,
  rejectionReason: null,
  createdAt: date,
  updatedAt: date,
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function serve(routes: Record<string, () => Response>) {
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url);
    if (
      url.pathname === '/notifications' &&
      (url.searchParams.get('expectedUserId') !== user.id ||
        request.credentials !== 'include')
    )
      return new Response(null, { status: 403 });
    return routes[url.pathname]?.() ?? new Response(null, { status: 404 });
  });
}

it('opens an approval on the Teacher Dashboard with an expired access cookie', async () => {
  let expired = true;
  const unauthorized = () => new Response(null, { status: 401 });
  serve({
    '/auth/me': unauthorized,
    '/auth/refresh': () => {
      expired = false;
      return Response.json(user);
    },
    '/teacher/dashboard': () =>
      expired
        ? unauthorized()
        : Response.json({
            user,
            application: {
              ...application,
              status: 'APPROVED',
              approvedAt: date,
              phoneVerified: true,
              phoneVerifiedAt: date,
            },
            earnings: emptyTeacherEarnings,
            permissions: [],
            profile: { bio: null, introVideoUrl: null },
          }),
    '/teacher/courses': () =>
      expired
        ? unauthorized()
        : Response.json({
            courses: [],
            permittedOfferings: [],
            approvedCoursesCount: 0,
          }),
    '/notifications': () => Response.json([approval]),
  });
  render(<TeacherDashboardView messages={messages} />);
  expect(
    await screen.findByRole('link', { name: 'فتح لوحة تحكم المعلم' }),
  ).toHaveAttribute('href', '/teacher');
  expect(screen.getByRole('region', { name: 'الإشعارات' })).toHaveTextContent(
    approval.messageAr,
  );
  expect(replace).not.toHaveBeenCalled();
});

it('keeps the decision in the former applicant’s inbox after promotion to Admin', async () => {
  serve({
    '/auth/me': () => Response.json({ ...user, role: 'ADMIN' }),
    '/notifications': () => Response.json([approval]),
    '/admin/teacher-applications': () =>
      Response.json({
        applications: [],
        counts: { submitted: 0, approved: 0, rejected: 0 },
      }),
  });
  render(
    <AdminShellView messages={messages} initialSection="teacherApplications" />,
  );
  expect(await screen.findByText(approval.messageAr)).toBeVisible();
});

it.each(['APPROVED', 'REJECTED'])(
  'updates a waiting applicant when the application is %s',
  async (decision) => {
    vi.useFakeTimers();
    let status = 'SUBMITTED';
    const rejection = {
      ...approval,
      messageAr: 'تم رفض طلب انضمامك كمعلم في معافر.',
      href: '/teacher/apply',
      linkLabelAr: 'عرض سبب الرفض وتعديل الطلب',
    };
    serve({
      '/auth/me': () =>
        Response.json({ ...user, teacherApplicationStatus: status }),
      '/teacher/application': () =>
        Response.json({
          application: {
            ...application,
            status,
            rejectionReason:
              status === 'REJECTED' ? 'يرجى تحديث رابط الفيديو.' : null,
          },
        }),
      '/catalog/teaching-options': () => Response.json({ grades: [] }),
      '/notifications': () =>
        Response.json(status === 'REJECTED' ? [rejection] : []),
    });
    await act(async () => {
      render(<TeacherApplyView messages={messages} />);
    });
    expect(
      screen.getByText(messages.teacherApply.statuses.SUBMITTED),
    ).toBeVisible();
    status = decision;
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    if (decision === 'APPROVED') {
      expect(replace).toHaveBeenCalledWith('/teacher');
      return;
    }
    expect(screen.getByText(rejection.messageAr)).toBeVisible();
    expect(
      screen.getByRole('link', { name: rejection.linkLabelAr }),
    ).toHaveAttribute('href', '/teacher/apply');
    expect(screen.getByText('يرجى تحديث رابط الفيديو.')).toBeVisible();
    expect(
      screen.getByRole('button', {
        name: messages.teacherApply.submittedView.returnToDraftCta,
      }),
    ).toBeEnabled();
  },
);
