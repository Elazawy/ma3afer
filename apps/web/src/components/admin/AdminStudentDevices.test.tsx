import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { AdminShellView } from './AdminShellView';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const chrome = {
  id: 'b0000000-0000-4000-8000-000000000001',
  registrationVersion: 2,
  label: 'Chrome · Windows',
  lastActiveAt: '2026-12-22T12:00:00Z',
};
const safari = {
  id: 'b0000000-0000-4000-8000-000000000002',
  registrationVersion: 2,
  label: 'Safari · iPhone',
  lastActiveAt: '2026-12-23T12:00:00Z',
};
const student = {
  id: 'b0000000-0000-4000-8000-000000000003',
  name: 'يوسف خالد',
  email: 'youssef@example.com',
  phone: '+201012345678',
  devices: [chrome, safari],
};
const other = {
  ...student,
  id: 'b0000000-0000-4000-8000-000000000004',
  email: 'other@example.com',
  devices: [],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openWorkspace(account = student, stale = false) {
  const resets: unknown[] = [];
  vi.stubGlobal('fetch', async (req: Request) => {
    const route = new URL(req.url).pathname;
    if (route === '/auth/me')
      return Response.json({
        id: 'b0000000-0000-4000-8000-000000000005',
        role: 'ADMIN',
        displayName: 'مسؤول',
        email: 'admin@example.com',
        avatarUrl: null,
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      });
    if (
      route === '/admin/student-devices/search' &&
      (await req.json()).query === 'يوسف'
    ) {
      return Response.json({ students: [other, account], hasMore: false });
    }
    if (route === '/admin/student-devices/reset') {
      resets.push(await req.json());
      if (stale) return Response.json({}, { status: 404 });
      return Response.json({ ...student, devices: [safari] });
    }
    return Response.json({}, { status: 404 });
  });
  render(
    <AdminShellView
      messages={getMessages()}
      initialSection="studentDevices"
      apiBaseUrl="https://api.example.com"
    />,
  );
  const tab = await screen.findByRole('tab', { name: 'أجهزة الطلاب' });
  expect(tab).toHaveAttribute('aria-selected', 'true');
  const input = screen.getByRole('searchbox', { name: /اسم الطالب/ });
  expect(input.closest('section')).toHaveAttribute('dir', 'rtl');
  fireEvent.change(input, { target: { value: 'يوسف' } });
  fireEvent.click(screen.getByRole('button', { name: 'بحث' }));
  await screen.findByRole('button', { name: /other@example.com/ });
  return resets;
}

it('lets an Admin distinguish namesakes and confirm just the selected devices in Arabic', async () => {
  const resets = await openWorkspace();
  fireEvent.click(screen.getByRole('button', { name: /other@example.com/ }));
  expect(screen.getByText('لا توجد أجهزة نشطة لهذا الطالب.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'العودة إلى النتائج' }));
  fireEvent.click(screen.getByRole('button', { name: /youssef@example.com/ }));
  const review = screen.getByRole('button', { name: 'مراجعة الإزالة' });
  expect(review).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: /Chrome.*آخر نشاط/ }));
  fireEvent.click(review);
  expect(screen.getByText(student.email)).toBeVisible();
  expect(screen.getByText(student.phone)).toBeVisible();
  expect(screen.getByText(chrome.label)).toBeVisible();
  expect(screen.queryByText(safari.label)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
  expect(resets).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'مراجعة الإزالة' }));
  fireEvent.click(screen.getByRole('button', { name: 'تأكيد الإزالة' }));
  expect(await screen.findByText('تمت إزالة الأجهزة المحددة.')).toBeVisible();
  expect(resets).toEqual([
    {
      studentId: student.id,
      devices: [{ id: chrome.id, registrationVersion: 2 }],
    },
  ]);
  expect(screen.queryByText(chrome.label)).toBeNull();
  expect(screen.getByRole('checkbox', { name: /Safari/ })).not.toBeChecked();
});

it('distinguishes identical labels during review and keeps the account visible after a stale reset', async () => {
  const duplicate = { ...chrome, id: 'c1234567-0000-4000-8000-000000000008' };
  await openWorkspace({ ...student, devices: [chrome, duplicate] }, true);
  fireEvent.click(screen.getByRole('button', { name: /youssef@example.com/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /c1234567/ }));
  fireEvent.click(screen.getByRole('button', { name: 'مراجعة الإزالة' }));
  expect(screen.getByText(/c1234567/)).toBeVisible();
  expect(screen.queryByText(/b0000000/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'تأكيد الإزالة' }));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.getByText(student.email)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'تأكيد الإزالة' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'تحديث الأجهزة' }));
  expect(
    await screen.findByRole('checkbox', { name: /c1234567/ }),
  ).not.toBeChecked();
});
