import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { TeacherDashboardResponse } from '@ma3afer/shared';
import { emptyTeacherEarnings } from '@/lib/api/teacher-dashboard.fixtures';
import { getMessages } from '@/i18n';
import { TeacherDashboardView } from './TeacherDashboardView';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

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
  earnings: emptyTeacherEarnings,
  permissions: [],
  profile: { bio: 'مدرس فيزياء', introVideoUrl: 'https://example.org/intro' },
};

it('edits the public bio and clears the intro video on the signed-in Teacher’s dashboard', async ({
  onTestFinished,
}) => {
  const messages = getMessages('ar');
  const updated = { bio: 'مدرس الفيزياء الحديثة', introVideoUrl: null };
  const save = vi.fn().mockResolvedValueOnce(Response.json(updated));
  vi.stubGlobal('fetch', async (request: Request) => {
    switch (new URL(request.url).pathname) {
      case '/teacher/dashboard':
        return Response.json(sampleDashboard);
      case '/teacher/courses':
        return Response.json({
          courses: [],
          permittedOfferings: [],
          approvedCoursesCount: 0,
        });
      case '/teacher/profile':
        return save(request);
      default:
        return new Response(null, { status: 404 });
    }
  });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  render(<TeacherDashboardView messages={messages} />);
  const bio = await screen.findByLabelText('نبذة عنك');
  expect(bio).toHaveValue('مدرس فيزياء');
  expect(screen.getByRole('link', { name: 'عرض صفحتي' })).toHaveAttribute(
    'href',
    `/teachers/${sampleDashboard.user.id}`,
  );
  fireEvent.change(bio, { target: { value: updated.bio } });
  const video = screen.getByLabelText('رابط الفيديو التعريفي');
  expect(video).toHaveValue('https://example.org/intro');
  fireEvent.change(video, { target: { value: 'http://example.org/intro' } });
  const submit = screen.getByRole('button', { name: 'حفظ التغييرات' });
  fireEvent.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent('HTTPS');
  expect(save).not.toHaveBeenCalled();
  fireEvent.change(video, { target: { value: '' } });
  fireEvent.click(submit);
  expect(await screen.findByText('تم تحديث صفحتك العامة.')).toBeVisible();
  const request = save.mock.calls[0]![0] as Request;
  expect(new URL(request.url).pathname).toBe('/teacher/profile');
  expect(request.method).toBe('PUT');
  expect(request.credentials).toBe('include');
  expect(await request.json()).toEqual(updated);
});
