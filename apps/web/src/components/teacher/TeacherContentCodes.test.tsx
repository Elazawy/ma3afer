import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { TeacherContentCodes } from './TeacherContentCodes';

const path = '/teacher/content-code-batches';
const target = {
  targetId: '70000000-0000-4000-8000-000000000001',
  targetType: 'PACKAGE',
  title: 'باقة الحركة',
  courseTitle: 'الفيزياء',
  pricePiasters: 4005,
};
const summary = {
  targetId: target.targetId,
  targetType: target.targetType,
  title: target.title,
  id: '70000000-0000-4000-8000-000000000002',
  createdAt: '2026-12-19T15:00:00.000Z',
  expiresOn: '2099-01-01',
  quantity: 2,
  pricePiasters: 4005,
  commissionRateBps: 1250,
  commissionPiasters: 1001,
};
const codes = [
  { code: 'CC-AAAAA-BBBBB-CCCCC-DDDDD', status: 'ACTIVE' },
  { code: 'CC-EEEEE-FFFFF-GGGGG-HHHHH', status: 'ACTIVE' },
] as const;
const workspace = {
  targets: [target],
  commissionRateBps: 1250,
  availablePiasters: 2000,
  batches: [],
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
function open(
  handle: (req: Request, route: string) => Response | Promise<Response>,
) {
  vi.stubGlobal('fetch', (req: Request) =>
    Promise.resolve(handle(req, new URL(req.url).pathname)),
  );
  render(
    <TeacherContentCodes
      messages={getMessages()}
      apiBaseUrl="https://api.example.com"
    />,
  );
  click('إدارة الأكواد');
}

async function review() {
  const option = await screen.findByRole('option', { name: /باقة الحركة/ });
  change('المحاضرة أو الباقة', (option as HTMLOptionElement).value);
  change('عدد الأكواد', '2');
  change('آخر يوم لتفعيل الكود', '2099-01-01');
  click('مراجعة العمولة');
}

it('shows the Arabic RTL batch commission before confirmation and retries an interrupted response without changing the request ID', async () => {
  const requests: unknown[] = [];
  open(async (req, route) => {
    if (route === path && req.method === 'POST') {
      requests.push(await req.json());
      if (requests.length === 1) throw new TypeError('Offline');
      return Response.json({ ...summary, codes }, { status: 201 });
    }
    return Response.json(workspace);
  });
  await review();
  expect(screen.getByText('10.01 ج.م').closest('[dir="rtl"]')).toBeTruthy();
  expect(screen.getByText(/12.5%/)).toBeVisible();
  expect(requests).toHaveLength(0);
  click('تأكيد الإصدار والخصم');
  await screen.findByRole('alert');
  click('تأكيد الإصدار والخصم');
  expect(await screen.findByText(codes[0].code)).toHaveAttribute('dir', 'ltr');
  expect(requests[0]).toEqual({
    targetId: target.targetId,
    targetType: 'PACKAGE',
    quantity: 2,
    expiresOn: '2099-01-01',
    pricePiasters: 4005,
    commissionRateBps: 1250,
    requestId: expect.any(String),
  });
  expect(requests[1]).toEqual(requests[0]);
  expect(screen.getByText('9.99 ج.م')).toBeVisible();
});

it('reopens a batch, downloads only active codes and confirms individual revocation', async () => {
  let revoked: unknown;
  open(async (req, route) => {
    if (route === path)
      return Response.json({ ...workspace, targets: [], batches: [summary] });
    if (route === path + '/' + summary.id + '/revoke' && req.method === 'POST')
      revoked = await req.json();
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
  fireEvent.change(picker, { target: { value: summary.id } });
  expect(await screen.findByText('مستخدم')).toBeVisible();
  const download = screen.getByRole('link', { name: 'تنزيل الأكواد النشطة' });
  expect(decodeURIComponent(download.getAttribute('href')!)).toContain(
    codes[1].code,
  );
  expect(download.getAttribute('href')).not.toContain(codes[0].code);
  click('إلغاء الكود');
  expect(revoked).toBeUndefined();
  click('تأكيد الإلغاء');
  expect(await screen.findByText('ملغى')).toBeVisible();
  expect(revoked).toEqual({ code: codes[1].code });
  expect(
    screen.queryByRole('link', { name: 'تنزيل الأكواد النشطة' }),
  ).toBeNull();
  expect(screen.queryByRole('button', { name: 'إلغاء الكود' })).toBeNull();
});

it('keeps the full offer readable at confirmation and blocks spending more than available Earnings', async () => {
  open(() => Response.json({ ...workspace, availablePiasters: 1000 }));
  await review();
  expect(screen.getByText('باقة الحركة')).toBeVisible();
  expect(screen.getByText('40.05 ج.م')).toBeVisible();
  expect(screen.getByText('2099-01-01')).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'الأرباح المتاحة لا تكفي',
  );
  expect(
    screen.getByRole('button', { name: 'تأكيد الإصدار والخصم' }),
  ).toBeDisabled();
  click('تراجع');
  expect(screen.getByLabelText('عدد الأكواد')).toHaveValue(2);
});

it('restores the expiry field if the date passes during review', async () => {
  open((req) =>
    req.method === 'POST'
      ? Response.json(
          { fieldErrors: { expiresOn: 'تاريخ الصلاحية انتهى.' } },
          { status: 400 },
        )
      : Response.json(workspace),
  );
  await review();
  click('تأكيد الإصدار والخصم');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'اختر تاريخ اليوم',
  );
  expect(
    screen.getByLabelText('آخر يوم لتفعيل الكود'),
  ).toHaveAccessibleDescription('اختر تاريخ اليوم أو تاريخًا لاحقًا.');
  expect(screen.getByLabelText('آخر يوم لتفعيل الكود')).toBeEnabled();
});

it('keeps the affected code in view if revocation fails', async () => {
  open((req, route) => {
    if (route === path)
      return Response.json({ ...workspace, batches: [summary] });
    if (req.method === 'POST') return Response.json({}, { status: 500 });
    return Response.json({ ...summary, codes });
  });
  const picker = await screen.findByRole('combobox', {
    name: 'الدفعات الصادرة',
  });
  fireEvent.change(picker, { target: { value: summary.id } });
  const buttons = await screen.findAllByRole('button', { name: 'إلغاء الكود' });
  fireEvent.click(buttons[0]!);
  click('تأكيد الإلغاء');
  const alert = await screen.findByRole('alert');
  expect(alert.closest('li')).toHaveTextContent(codes[0].code);
  expect(screen.getByText(codes[1].code)).toBeVisible();
});
