import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  REFUND_ERROR_CODES,
  type RefundEligibilityReason,
  type RefundIneligibilityReason,
  type RefundTargetType,
} from '@ma3afer/shared';
import { getMessages } from '@/i18n';
import { AdminShellView } from './AdminShellView';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const baseUrl = 'https://api.example.com';
const policyPath = '/admin/refunds/policy';
const eligibilityPath = '/admin/refunds/eligibility';

const RECEIPT_TX_ID = '550e8400-e29b-41d4-a716-446655440010';
const PACKAGE_TX_ID = '550e8400-e29b-41d4-a716-446655440020';

function buildEligibility(
  overrides: Partial<{
    eligible: boolean;
    reasonCode: RefundEligibilityReason;
    ineligibilityReasons: RefundIneligibilityReason[];
    targetType: RefundTargetType;
    targetTitle: string;
    lectureCount: number;
    refundWatchThresholdPercent: number | null;
    earningHoldDays: number;
    watchedPercent: number | null;
    watchedPercentBps: number | null;
    coverageDeterminable: boolean;
    missingDurationVideoCount: number;
    hasOverlappingAccess: boolean;
    overlappingLectureCount: number;
  }> = {},
) {
  return {
    eligible: overrides.eligible ?? true,
    reasonCode: overrides.reasonCode ?? 'ELIGIBLE',
    ineligibilityReasons: overrides.ineligibilityReasons ?? [],
    evaluatedAt: '2026-12-21T12:00:00.000Z',
    purchase: {
      id: '550e8400-e29b-41d4-a716-446655440001',
      receiptTransactionId:
        overrides.targetType === 'PACKAGE' ? PACKAGE_TX_ID : RECEIPT_TX_ID,
      entitlementId: '550e8400-e29b-41d4-a716-446655440003',
      status: 'COMPLETED' as const,
      pricePiasters: 3005,
      commissionRateBps: 1000,
      commissionPiasters: 301,
      earningPiasters: 2704,
      purchasedAt: '2026-12-20T12:00:00.000Z',
      refundWindowEndsAt: '2026-12-23T12:00:00.000Z',
      withinRefundWindow: true,
      earningSettled: false,
      settledAt: null,
    },
    student: {
      id: '550e8400-e29b-41d4-a716-446655440004',
      fullNameAr: 'يوسف خالد',
      email: 'student@example.com',
      verifiedPhone: '01012345678',
    },
    teacher: {
      id: '550e8400-e29b-41d4-a716-446655440005',
      displayName: 'أ. أحمد علي',
      email: 'teacher@example.com',
    },
    target: {
      type: overrides.targetType ?? 'LECTURE',
      id: '550e8400-e29b-41d4-a716-446655440006',
      title: overrides.targetTitle ?? 'محاضرة السرعة',
      recordedTitle: overrides.targetTitle ?? 'محاضرة السرعة',
      courseId: '550e8400-e29b-41d4-a716-446655440007',
      courseTitle: 'الفيزياء للثانوية العامة',
      lectureCount: overrides.lectureCount ?? 1,
    },
    policy: {
      earningHoldDays: overrides.earningHoldDays ?? 7,
      refundWindowDays: 3 as const,
      refundWatchThresholdPercent:
        overrides.refundWatchThresholdPercent === undefined
          ? 25
          : overrides.refundWatchThresholdPercent,
    },
    watchCoverage: {
      watchedPercent:
        overrides.watchedPercent === undefined ? 19 : overrides.watchedPercent,
      watchedPercentBps:
        overrides.watchedPercentBps === undefined
          ? 1999
          : overrides.watchedPercentBps,
      watchedMs: 19_999,
      knownDurationMs: 100_000,
      videoCount: 2,
      missingDurationVideoCount: overrides.missingDurationVideoCount ?? 0,
      coverageDeterminable: overrides.coverageDeterminable ?? true,
      hasOverlappingAccess: overrides.hasOverlappingAccess ?? false,
      overlappingLectureCount: overrides.overlappingLectureCount ?? 0,
    },
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openAdminRefunds(
  handle: (req: Request, url: URL) => Response | Promise<Response>,
) {
  vi.stubGlobal('fetch', (req: Request) => {
    const url = new URL(req.url);
    if (url.pathname === '/auth/me') {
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
    return Promise.resolve(handle(req, url));
  });
  render(
    <AdminShellView
      initialSection="refunds"
      apiBaseUrl={baseUrl}
      messages={getMessages()}
    />,
  );
}

it('shows 7-day hold default and unconfigured watch threshold notice, rejects invalid values, and saves valid Arabic-Indic inputs', async () => {
  let currentPolicy = {
    earningHoldDays: 7,
    refundWatchThresholdPercent: null as number | null,
  };
  const putBodies: unknown[] = [];

  openAdminRefunds(async (req, url) => {
    if (url.pathname === policyPath && req.method === 'GET') {
      return Response.json(currentPolicy);
    }
    if (url.pathname === policyPath && req.method === 'PUT') {
      const body = (await req.json()) as typeof currentPolicy;
      putBodies.push(body);
      currentPolicy = body;
      return Response.json(currentPolicy);
    }
    return Response.json({}, { status: 404 });
  });

  const tab = await screen.findByRole('tab', {
    name: 'الاسترداد واحتجاز الأرباح',
  });
  expect(tab).toHaveAttribute('aria-selected', 'true');

  const holdInput = await screen.findByLabelText(
    'مدة احتجاز أرباح المعلم (بالأيام)',
  );
  const thresholdInput = screen.getByLabelText(
    'الحد الأقصى لنسبة المشاهدة للاسترداد (%)',
  );
  expect(holdInput.closest('[dir="rtl"]')).toBeTruthy();
  expect(holdInput).toHaveValue('7');
  expect(thresholdInput).toHaveValue('');
  expect(screen.getByText('يلزم ضبط النسبة')).toBeVisible();

  // Reject invalid hold (< 3) and invalid watch threshold (0) without sending PUT.
  fireEvent.change(holdInput, { target: { value: '2' } });
  fireEvent.change(thresholdInput, { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'حفظ إعدادات السياسة' }));
  expect(
    await screen.findByText('الحد الأدنى لمدة احتجاز الأرباح هو 3 أيام.'),
  ).toBeVisible();
  expect(
    screen.getByText('نسبة المشاهدة يجب أن تكون بين 1% و100%.'),
  ).toBeVisible();
  expect(putBodies).toHaveLength(0);

  // Reject decimal / >100 / >365 values.
  fireEvent.change(holdInput, { target: { value: '366' } });
  fireEvent.change(thresholdInput, { target: { value: '12.5' } });
  fireEvent.click(screen.getByRole('button', { name: 'حفظ إعدادات السياسة' }));
  expect(
    await screen.findByText('الحد الأقصى لمدة احتجاز الأرباح هو 365 يومًا.'),
  ).toBeVisible();
  expect(
    screen.getByText('أدخل نسبة مئوية صحيحة دون كسور (من 1 إلى 100).'),
  ).toBeVisible();
  expect(putBodies).toHaveLength(0);

  // Accept Arabic-Indic numerals and save.
  fireEvent.change(holdInput, { target: { value: '٥' } });
  fireEvent.change(thresholdInput, { target: { value: '٢٥' } });
  fireEvent.click(screen.getByRole('button', { name: 'حفظ إعدادات السياسة' }));

  expect(
    await screen.findByText('تم حفظ إعدادات الاسترداد واحتجاز الأرباح.'),
  ).toBeVisible();
  expect(putBodies).toEqual([
    { earningHoldDays: 5, refundWatchThresholdPercent: 25 },
  ]);
  expect(screen.queryByText('يلزم ضبط النسبة')).not.toBeInTheDocument();
  expect(screen.getByText('< 25%')).toBeVisible();
});

it('displays Lecture and Package eligibility details, overlapping access, missing duration, Content Code rejection, and rechecks after policy update', async () => {
  let currentPolicy = {
    earningHoldDays: 7,
    refundWatchThresholdPercent: null as number | null,
  };

  openAdminRefunds(async (req, url) => {
    if (url.pathname === policyPath && req.method === 'GET') {
      return Response.json(currentPolicy);
    }
    if (url.pathname === policyPath && req.method === 'PUT') {
      currentPolicy = (await req.json()) as typeof currentPolicy;
      return Response.json(currentPolicy);
    }
    if (url.pathname === eligibilityPath && req.method === 'GET') {
      const receipt = url.searchParams.get('receipt');
      if (receipt === RECEIPT_TX_ID) {
        if (currentPolicy.refundWatchThresholdPercent === null) {
          return Response.json(
            buildEligibility({
              eligible: false,
              reasonCode: 'WATCH_THRESHOLD_NOT_CONFIGURED',
              ineligibilityReasons: ['WATCH_THRESHOLD_NOT_CONFIGURED'],
              refundWatchThresholdPercent: null,
              watchedPercent: 19,
              watchedPercentBps: 1999,
            }),
          );
        }
        return Response.json(
          buildEligibility({
            eligible: true,
            reasonCode: 'ELIGIBLE',
            ineligibilityReasons: [],
            refundWatchThresholdPercent:
              currentPolicy.refundWatchThresholdPercent,
            earningHoldDays: currentPolicy.earningHoldDays,
            watchedPercent: 19,
            watchedPercentBps: 1999,
          }),
        );
      }
      if (receipt === PACKAGE_TX_ID) {
        return Response.json(
          buildEligibility({
            eligible: false,
            reasonCode: 'MISSING_VIDEO_DURATION',
            ineligibilityReasons: ['MISSING_VIDEO_DURATION'],
            targetType: 'PACKAGE',
            targetTitle: 'باقة شهر نوفمبر',
            lectureCount: 2,
            watchedPercent: null,
            watchedPercentBps: null,
            coverageDeterminable: false,
            missingDurationVideoCount: 1,
            hasOverlappingAccess: true,
            overlappingLectureCount: 1,
          }),
        );
      }
      if (receipt === 'CODE-1234') {
        return Response.json(
          {
            statusCode: 409,
            code: REFUND_ERROR_CODES.CONTENT_CODE_NOT_REFUNDABLE,
            message:
              'أكواد المحتوى غير مؤهلة للاسترداد؛ الاسترداد متاح فقط لعمليات الشراء من المحفظة.',
          },
          { status: 409 },
        );
      }
      return Response.json(
        {
          statusCode: 404,
          code: REFUND_ERROR_CODES.PURCHASE_NOT_FOUND,
          message: 'لم يتم العثور على عملية شراء بهذا الإيصال.',
        },
        { status: 404 },
      );
    }
    return Response.json({}, { status: 404 });
  });

  const receiptInput = await screen.findByLabelText(
    'رقم إيصال الشراء أو رقم العملية',
  );
  const checkButton = screen.getByRole('button', { name: 'فحص الأهلية' });

  // 1. Check Lecture Purchase while threshold is unconfigured -> ineligible.
  fireEvent.change(receiptInput, { target: { value: RECEIPT_TX_ID } });
  fireEvent.click(checkButton);
  expect(await screen.findByText('غير مؤهل للاسترداد')).toBeVisible();
  expect(
    screen.getByText('لم يتم ضبط نسبة المشاهدة المسموح بها للاسترداد بعد.'),
  ).toBeVisible();
  expect(screen.getByText('30.05')).toBeVisible();
  expect(screen.getByText('19.99%')).toBeVisible();
  expect(screen.getByText('محاضرة السرعة')).toBeVisible();

  // 2. Configure threshold -> loaded receipt automatically rechecks and becomes eligible!
  const thresholdInput = screen.getByLabelText(
    'الحد الأقصى لنسبة المشاهدة للاسترداد (%)',
  );
  fireEvent.change(thresholdInput, { target: { value: '25' } });
  fireEvent.click(screen.getByRole('button', { name: 'حفظ إعدادات السياسة' }));
  expect(await screen.findByText('مؤهل للاسترداد')).toBeVisible();

  // 3. Check Package receipt with missing duration & overlapping access.
  fireEvent.change(receiptInput, { target: { value: PACKAGE_TX_ID } });
  fireEvent.click(checkButton);
  expect(await screen.findByText('باقة شهر نوفمبر')).toBeVisible();
  expect(screen.getByText('غير محددة (مدة فيديو غير متوفرة)')).toBeVisible();
  expect(
    screen.getByText(/يوجد وصول متداخل مستقل يغطي 1 محاضرة/),
  ).toBeVisible();
  expect(screen.getByText(/يوجد 1 فيديو جاهز بدون مدة مسجلة/)).toBeVisible();

  // 4. Content Code redemption rejected with clear Arabic alert.
  fireEvent.change(receiptInput, { target: { value: 'CODE-1234' } });
  fireEvent.click(checkButton);
  expect(
    await screen.findByText(
      'أكواد المحتوى غير مؤهلة للاسترداد؛ الاسترداد متاح فقط لعمليات الشراء من المحفظة.',
    ),
  ).toBeVisible();

  // 5. Unknown receipt shows not found alert.
  fireEvent.change(receiptInput, { target: { value: 'missing-id' } });
  fireEvent.click(checkButton);
  expect(
    await screen.findByText('لم يتم العثور على عملية شراء بهذا الإيصال.'),
  ).toBeVisible();
});

async function reviewReceipt() {
  const input = await screen.findByLabelText('رقم إيصال الشراء أو رقم العملية');
  fireEvent.change(input, { target: { value: RECEIPT_TX_ID } });
  fireEvent.click(screen.getByRole('button', { name: 'فحص الأهلية' }));
  return screen.findByRole('button', { name: 'تأكيد الاسترداد إلى المحفظة' });
}

it('confirms only the reviewed Purchase and shows the Wallet Refund receipt in Arabic', async () => {
  const review = buildEligibility();
  const posts: unknown[] = [];
  const transactionId = '550e8400-e29b-41d4-a716-446655440099';
  openAdminRefunds(async (req, url) => {
    if (url.pathname === policyPath) return Response.json(review.policy);
    if (url.pathname === eligibilityPath) return Response.json(review);
    if (req.method === 'POST' && url.pathname === '/admin/refunds') {
      posts.push(await req.json());
      return Response.json({
        ...review,
        eligible: false,
        reasonCode: 'ALREADY_REFUNDED',
        ineligibilityReasons: ['ALREADY_REFUNDED'],
        purchase: { ...review.purchase, status: 'REFUNDED' },
        refund: {
          transactionId,
          adminId: 'b0000000-0000-4000-8000-000000000099',
          refundedAt: '2026-12-21T12:01:00.000Z',
        },
      });
    }
    return Response.json({}, { status: 404 });
  });
  const confirm = await reviewReceipt();
  const summary = screen.getByRole('region', {
    name: 'تأكيد الاسترداد إلى المحفظة',
  });
  expect(summary).toHaveAttribute('dir', 'rtl');
  expect(summary).toHaveTextContent('يوسف خالد');
  expect(summary).toHaveTextContent('محاضرة السرعة');
  expect(summary).toHaveTextContent('30.05 ج.م');
  expect(posts).toEqual([]);
  fireEvent.click(confirm);
  expect(confirm).toBeDisabled();
  expect(await screen.findByText('تم ردّ المبلغ إلى المحفظة')).toBeVisible();
  expect(screen.getByText(transactionId)).toBeVisible();
  expect(screen.queryByText('قيد الاحتجاز (معلّقة)')).not.toBeInTheDocument();
  expect(confirm).not.toBeInTheDocument();
  expect(posts).toEqual([{ purchaseId: review.purchase.id }]);
});

it('rechecks a stale review after a conflict and removes the confirmation action', async () => {
  let watched = false;
  openAdminRefunds((req, url) => {
    if (url.pathname === policyPath)
      return Response.json(buildEligibility().policy);
    if (req.method === 'POST') {
      watched = true;
      return Response.json(
        { code: 'WATCH_THRESHOLD_REACHED' },
        { status: 409 },
      );
    }
    return Response.json(
      watched
        ? buildEligibility({
            eligible: false,
            reasonCode: 'WATCH_THRESHOLD_REACHED',
            ineligibilityReasons: ['WATCH_THRESHOLD_REACHED'],
            watchedPercent: 25,
            watchedPercentBps: 2500,
          })
        : buildEligibility(),
    );
  });
  fireEvent.click(await reviewReceipt());
  expect(
    await screen.findByText(
      'وصلت نسبة مشاهدة الطالب إلى الحد المضبوط للاسترداد أو تجاوزته.',
    ),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'تأكيد الاسترداد إلى المحفظة' }),
  ).not.toBeInTheDocument();
});
