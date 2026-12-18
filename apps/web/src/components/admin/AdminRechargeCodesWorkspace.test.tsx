import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { AdminShellView } from './AdminShellView';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const baseUrl = 'https://api.example.com';
const path = '/admin/recharge-code-batches';
const teacher = {
  id: 'b0000000-0000-4000-8000-000000000001',
  displayName: 'عمر علي',
  email: null,
  avatarUrl: null,
  phone: null,
  approvedAt: null,
  permissionsCount: 0,
};
const summary = {
  id: '70000000-0000-4000-8000-000000000001',
  valuePiasters: 12550,
  quantity: 2,
  teacherId: teacher.id,
  createdAt: '2026-12-18T10:00:00.000Z',
  expiresOn: '2099-01-31',
};
const codes = [
  { code: 'RC-AAAAA-BBBBB-CCCCC-DDDDD', status: 'ACTIVE' },
  { code: 'RC-EEEEE-FFFFF-GGGGG-HHHHH', status: 'ACTIVE' },
] as const;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openWorkspace(
  handle: (req: Request, route: string) => Response | Promise<Response>,
  getTeachers: () => unknown[] = () => [teacher],
) {
  vi.stubGlobal('fetch', (req: Request) => {
    const route = new URL(req.url).pathname;
    if (route === '/auth/me')
      return Promise.resolve(
        Response.json({
          id: 'b0000000-0000-4000-8000-000000000002',
          email: null,
          displayName: null,
          avatarUrl: null,
          role: 'ADMIN',
          onboardingCompleted: false,
          teacherApplicationStatus: null,
        }),
      );
    if (route === '/admin/teachers')
      return Promise.resolve(Response.json({ teachers: getTeachers() }));
    return Promise.resolve(handle(req, route));
  });
  render(
    <AdminShellView
      initialSection="rechargeCodes"
      apiBaseUrl={baseUrl}
      messages={getMessages()}
    />,
  );
}

it('issues a tagged batch from the RTL Admin tab, converts EGP and links to both downloads', async () => {
  let issued: unknown;
  openWorkspace(async (req, route) => {
    if (route === path && req.method === 'POST') {
      issued = await req.json();
      return Response.json({ ...summary, codes }, { status: 201 });
    }
    return Response.json({ batches: [] });
  });
  expect(
    await screen.findByRole('tab', { name: 'أكواد الشحن' }),
  ).toHaveAttribute('aria-selected', 'true');
  await screen.findByRole('option', { name: /عمر علي/ });
  const change = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  change('قيمة الكود بالجنيه', '125.50');
  change('عدد الأكواد', '2');
  change('صالح حتى', '2099-01-31');
  change('المعلم (اختياري)', teacher.id);
  fireEvent.click(screen.getByRole('button', { name: 'إصدار الدفعة' }));
  const first = await screen.findByText(codes[0].code);
  expect(first.closest('[dir="rtl"]')).toBeTruthy();
  expect(first).toHaveAttribute('dir', 'ltr');
  expect(issued).toEqual({
    valuePiasters: 12550,
    quantity: 2,
    teacherId: teacher.id,
    expiresOn: '2099-01-31',
  });
  expect(screen.getAllByText('نشط')).toHaveLength(2);
  for (const ext of ['csv', 'pdf']) {
    expect(
      screen.getByRole('link', { name: new RegExp(ext, 'i') }),
    ).toHaveAttribute('href', baseUrl + path + '/' + summary.id + '/' + ext);
  }
});

it('reopens batches, preserves redeemed codes on confirmation and hides revocation for expired codes', async () => {
  const expired = {
    ...summary,
    id: '70000000-0000-4000-8000-000000000002',
    teacherId: null,
    expiresOn: '2026-01-01',
  };
  let revoked = false;
  openWorkspace((req, route) => {
    if (route === path) return Response.json({ batches: [summary, expired] });
    if (route === path + '/' + expired.id)
      return Response.json({
        ...expired,
        codes: codes.map((item) => ({ ...item, status: 'EXPIRED' })),
      });
    if (route === path + '/' + summary.id + '/revoke' && req.method === 'POST')
      revoked = true;
    return Response.json({
      ...summary,
      codes: [
        { ...codes[0], status: 'REDEEMED' },
        { ...codes[1], status: revoked ? 'REVOKED' : 'ACTIVE' },
      ],
    });
  });
  const picker = await screen.findByRole('combobox', {
    name: 'الدفعات الصادرة',
  });
  const select = (id: string) =>
    fireEvent.change(picker, { target: { value: id } });
  select(summary.id);
  expect(await screen.findByText('مستخدم')).toBeVisible();
  const revoke = { name: 'إلغاء الأكواد النشطة' };
  fireEvent.click(screen.getByRole('button', revoke));
  expect(revoked).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'تأكيد الإلغاء' }));
  expect(await screen.findByText('ملغى')).toBeVisible();
  expect(screen.getByText('مستخدم')).toBeVisible();
  expect(screen.queryByRole('button', revoke)).toBeNull();
  select(expired.id);
  expect(await screen.findAllByText('منتهي الصلاحية')).toHaveLength(2);
  expect(screen.queryByRole('button', revoke)).toBeNull();
});

it('rejects sub-piaster values beside the field and lets the Admin correct them without a Teacher', async () => {
  const requests: unknown[] = [];
  openWorkspace(async (req) => {
    if (req.method === 'POST') {
      requests.push(await req.json());
      return Response.json(
        { ...summary, teacherId: null, codes },
        { status: 201 },
      );
    }
    return Response.json({ batches: [] });
  });
  await screen.findByText('لم تصدر أي دفعات بعد.');
  const value = screen.getByLabelText('قيمة الكود بالجنيه');
  fireEvent.change(value, { target: { value: '125.501' } });
  fireEvent.change(screen.getByLabelText('عدد الأكواد'), {
    target: { value: '2' },
  });
  fireEvent.change(screen.getByLabelText('صالح حتى'), {
    target: { value: summary.expiresOn },
  });
  const issue = screen.getByRole('button', { name: 'إصدار الدفعة' });
  fireEvent.click(issue);
  expect(value).toHaveAttribute('aria-invalid', 'true');
  expect(requests).toHaveLength(0);
  fireEvent.change(value, { target: { value: '125.50' } });
  fireEvent.click(issue);
  await screen.findByText(codes[0].code);
  expect(requests).toEqual([
    { valuePiasters: 12550, quantity: 2, expiresOn: summary.expiresOn },
  ]);
});

it('distinguishes namesakes and keeps a draft Teacher tag when refreshing batches', async () => {
  const namesakes = [
    { ...teacher, email: 'first@example.org' },
    {
      ...teacher,
      id: 'b0000000-0000-4000-8000-000000000003',
      email: 'second@example.org',
    },
  ];
  openWorkspace(
    () => Response.json({ batches: [] }),
    () => namesakes,
  );
  const picker = await screen.findByLabelText('المعلم (اختياري)');
  await screen.findByRole('option', { name: /عمر علي.*first@example.org/ });
  fireEvent.change(picker, { target: { value: teacher.id } });
  const refresh = screen.getByRole('button', { name: 'تحديث' });
  fireEvent.click(refresh);
  await screen.findByText('لم تصدر أي دفعات بعد.');
  expect(picker).toHaveValue(teacher.id);
  namesakes.shift();
  fireEvent.click(refresh);
  await screen.findByText('لم تصدر أي دفعات بعد.');
  expect(picker).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('button', { name: 'إصدار الدفعة' })).toBeDisabled();
});

it('marks a date rejected by the server at midnight using Arabic copy beside the field', async () => {
  openWorkspace((req) =>
    req.method === 'POST'
      ? Response.json(
          {
            message: 'Date expired',
            fieldErrors: { expiresOn: 'Date expired' },
          },
          { status: 400 },
        )
      : Response.json({ batches: [] }),
  );
  await screen.findByText('لم تصدر أي دفعات بعد.');
  fireEvent.change(screen.getByLabelText('قيمة الكود بالجنيه'), {
    target: { value: '125.50' },
  });
  fireEvent.change(screen.getByLabelText('عدد الأكواد'), {
    target: { value: '2' },
  });
  const date = screen.getByLabelText('صالح حتى');
  fireEvent.change(date, { target: { value: summary.expiresOn } });
  fireEvent.click(screen.getByRole('button', { name: 'إصدار الدفعة' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'اختر تاريخ اليوم أو تاريخًا لاحقًا.',
  );
  expect(date).toHaveAccessibleDescription('اختر تاريخ اليوم أو تاريخًا لاحقًا.');
});
