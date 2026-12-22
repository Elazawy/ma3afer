import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { AdminShellView } from './AdminShellView';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const baseUrl = 'https://api.example.com';
const commissionPath = '/admin/platform-commission';

const teacherA = {
  id: 'b0000000-0000-4000-8000-000000000001',
  displayName: 'أحمد علي',
  email: 'ahmed@example.com',
  overrideCommissionRateBps: null as number | null,
  effectiveCommissionRateBps: 1000,
};

const teacherB = {
  id: 'b0000000-0000-4000-8000-000000000002',
  displayName: 'سارة حسن',
  email: 'sara@example.com',
  overrideCommissionRateBps: 0 as number | null,
  effectiveCommissionRateBps: 0,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openAdminCommission(
  handle: (req: Request, route: string) => Response | Promise<Response>,
) {
  vi.stubGlobal('fetch', (req: Request) => {
    const route = new URL(req.url).pathname;
    if (route === '/auth/me') {
      return Promise.resolve(
        Response.json({
          id: 'b0000000-0000-4000-8000-000000000099',
          email: 'admin@example.com',
          displayName: 'مسؤول المنصة',
          avatarUrl: null,
          role: 'ADMIN',
          onboardingCompleted: true,
          teacherApplicationStatus: null,
        }),
      );
    }
    return Promise.resolve(handle(req, route));
  });
  render(
    <AdminShellView
      initialSection="platformCommission"
      apiBaseUrl={baseUrl}
      messages={getMessages()}
    />,
  );
}

it('shows global rate, distinguishes absent vs 0% override, and adds, changes, and clears overrides in Arabic RTL', async () => {
  let globalBps = 1000;
  const overrides = new Map<string, number | null>([
    [teacherA.id, null],
    [teacherB.id, 0],
  ]);
  const calls: Array<{ method: string; route: string; body: unknown }> = [];

  const buildSnapshot = () => ({
    globalCommissionRateBps: globalBps,
    teachers: [teacherA, teacherB].map((t) => {
      const override = overrides.get(t.id) ?? null;
      return {
        ...t,
        overrideCommissionRateBps: override,
        effectiveCommissionRateBps: override ?? globalBps,
      };
    }),
  });

  openAdminCommission(async (req, route) => {
    if (route === commissionPath && req.method === 'GET') {
      return Response.json(buildSnapshot());
    }
    if (route === commissionPath && req.method === 'PUT') {
      const body = (await req.json()) as { commissionRateBps: number };
      calls.push({ method: req.method, route, body });
      globalBps = body.commissionRateBps;
      return Response.json(buildSnapshot());
    }
    if (
      route.startsWith(`${commissionPath}/teachers/`) &&
      req.method === 'PUT'
    ) {
      const id = route.split('/').at(-1)!;
      const body = (await req.json()) as { commissionRateBps: number | null };
      calls.push({ method: req.method, route, body });
      overrides.set(id, body.commissionRateBps);
      const base = id === teacherA.id ? teacherA : teacherB;
      return Response.json({
        globalCommissionRateBps: globalBps,
        teacher: {
          ...base,
          overrideCommissionRateBps: body.commissionRateBps,
          effectiveCommissionRateBps: body.commissionRateBps ?? globalBps,
        },
      });
    }
    return Response.json({}, { status: 404 });
  });

  const tab = await screen.findByRole('tab', { name: 'عمولة المنصة' });
  expect(tab).toHaveAttribute('aria-selected', 'true');

  const globalInput = await screen.findByLabelText(
    'نسبة العمولة الافتراضية (%)',
  );
  expect(globalInput.closest('[dir="rtl"]')).toBeTruthy();
  expect(globalInput).toHaveValue('10');

  // Select Teacher B (has explicit 0% override)
  const picker = screen.getByLabelText('اختر المعلم');
  fireEvent.change(picker, { target: { value: teacherB.id } });
  expect(screen.getByText('استثناء مخصص')).toBeVisible();
  expect(screen.getByText('مطبّقة من استثناء المعلم')).toBeVisible();
  expect(screen.getByLabelText('نسبة استثناء المعلم (%)')).toHaveValue('0');
  expect(
    screen.getByRole('button', { name: 'إزالة الاستثناء والعودة للافتراضي' }),
  ).toBeVisible();

  // Select Teacher A (has no override -> uses global 10%)
  fireEvent.change(picker, { target: { value: teacherA.id } });
  expect(screen.getByText('لا يوجد استثناء')).toBeVisible();
  expect(screen.getByText('مطبّقة من النسبة الافتراضية')).toBeVisible();
  expect(screen.getByLabelText('نسبة استثناء المعلم (%)')).toHaveValue('');
  expect(
    screen.queryByRole('button', { name: 'إزالة الاستثناء والعودة للافتراضي' }),
  ).toBeNull();

  // Add a 0% override using Arabic-Indic digit ٠
  fireEvent.change(screen.getByLabelText('نسبة استثناء المعلم (%)'), {
    target: { value: '٠' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'حفظ الاستثناء' }));
  expect(await screen.findByText('تم حفظ استثناء المعلم.')).toBeVisible();
  expect(calls.at(-1)).toEqual({
    method: 'PUT',
    route: `${commissionPath}/teachers/${teacherA.id}`,
    body: { commissionRateBps: 0 },
  });
  expect(screen.getByText('استثناء مخصص')).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'إزالة الاستثناء والعودة للافتراضي' }),
  ).toBeVisible();

  // Change Teacher A override to 12.34% using Arabic-Indic digits & decimal separator
  fireEvent.change(screen.getByLabelText('نسبة استثناء المعلم (%)'), {
    target: { value: '١٢٫٣٤' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'تحديث الاستثناء' }));
  expect(await screen.findByText('تم حفظ استثناء المعلم.')).toBeVisible();
  expect(calls.at(-1)).toEqual({
    method: 'PUT',
    route: `${commissionPath}/teachers/${teacherA.id}`,
    body: { commissionRateBps: 1234 },
  });

  // Update global rate to 15.5% (1550 bps)
  fireEvent.change(globalInput, { target: { value: '15.5' } });
  fireEvent.click(
    screen.getByRole('button', { name: 'حفظ النسبة الافتراضية' }),
  );
  expect(
    await screen.findByText('تم حفظ النسبة الافتراضية لعمولة المنصة.'),
  ).toBeVisible();
  expect(calls.at(-1)).toEqual({
    method: 'PUT',
    route: commissionPath,
    body: { commissionRateBps: 1550 },
  });

  // Clear Teacher A override -> returns to current global 15.5%
  fireEvent.click(
    screen.getByRole('button', { name: 'إزالة الاستثناء والعودة للافتراضي' }),
  );
  expect(
    await screen.findByText(
      'تمت إزالة الاستثناء والعودة إلى النسبة الافتراضية.',
    ),
  ).toBeVisible();
  expect(calls.at(-1)).toEqual({
    method: 'PUT',
    route: `${commissionPath}/teachers/${teacherA.id}`,
    body: { commissionRateBps: null },
  });
  expect(screen.getByText('لا يوجد استثناء')).toBeVisible();
  expect(screen.getByText('مطبّقة من النسبة الافتراضية')).toBeVisible();
  expect(screen.getByLabelText('نسبة استثناء المعلم (%)')).toHaveValue('');

  // Teacher B's 0% override remained untouched at 0% despite the global change
  fireEvent.change(picker, { target: { value: teacherB.id } });
  expect(screen.getByText('استثناء مخصص')).toBeVisible();
  expect(screen.getByLabelText('نسبة استثناء المعلم (%)')).toHaveValue('0');
});

it('rejects invalid percentages client-side without calling the API and surfaces server failures', async () => {
  const puts: unknown[] = [];
  openAdminCommission(async (req, route) => {
    if (route === commissionPath && req.method === 'GET') {
      return Response.json({
        globalCommissionRateBps: 1000,
        teachers: [teacherA],
      });
    }
    if (req.method === 'PUT') {
      puts.push(await req.json());
      return Response.json(
        { message: 'فشل الحفظ على الخادم.' },
        { status: 500 },
      );
    }
    return Response.json({}, { status: 404 });
  });

  const globalInput = await screen.findByLabelText(
    'نسبة العمولة الافتراضية (%)',
  );

  for (const invalid of ['-1', '100.01', '12.345', '']) {
    fireEvent.change(globalInput, { target: { value: invalid } });
    fireEvent.click(
      screen.getByRole('button', { name: 'حفظ النسبة الافتراضية' }),
    );
    expect(globalInput).toHaveAttribute('aria-invalid', 'true');
  }
  expect(puts).toHaveLength(0);

  // Select Teacher A and submit empty override -> rejected client-side
  fireEvent.change(screen.getByLabelText('اختر المعلم'), {
    target: { value: teacherA.id },
  });
  const overrideInput = screen.getByLabelText('نسبة استثناء المعلم (%)');
  fireEvent.click(screen.getByRole('button', { name: 'حفظ الاستثناء' }));
  expect(overrideInput).toHaveAttribute('aria-invalid', 'true');
  expect(puts).toHaveLength(0);

  // Valid override submission that fails on server surfaces alert
  fireEvent.change(overrideInput, { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: 'حفظ الاستثناء' }));
  const serverError = await screen.findByText('فشل الحفظ على الخادم.');
  expect(serverError).toHaveAttribute('role', 'alert');
  expect(puts).toEqual([{ commissionRateBps: 2000 }]);
});
