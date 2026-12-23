import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, assert, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { StudentWalletPanel } from './StudentWalletPanel';

const profile = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  phone: '+201012345678',
  phoneVerified: false,
};
const messages = getMessages('ar');
afterEach(() => {
  vi.unstubAllGlobals();
});

it('shows an empty Wallet and reloads the latest EGP balance and signed activity', async () => {
  const fetchWallet = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ balancePiasters: 0, activity: [] }))
    .mockResolvedValueOnce(
      Response.json({
        balancePiasters: 9525,
        activity: [
          {
            transactionId: '550e8400-e29b-41d4-a716-446655440002',
            postedAt: '2026-12-17T14:00:00.000Z',
            descriptionAr: 'شراء محاضرة',
            amountPiasters: -3025,
          },
          {
            transactionId: '550e8400-e29b-41d4-a716-446655440001',
            postedAt: '2026-12-16T14:00:00.000Z',
            descriptionAr: 'شحن المحفظة',
            amountPiasters: 12550,
          },
        ],
      }),
    );
  vi.stubGlobal('fetch', fetchWallet);
  const first = render(
    <StudentWalletPanel
      profile={profile}
      messages={messages}
      apiBaseUrl="https://api.example.test"
    />,
  );
  expect(await screen.findByText('0')).toBeVisible();
  expect(screen.getByText('لا توجد حركات في محفظتك حتى الآن.')).toBeVisible();
  first.unmount();

  render(
    <StudentWalletPanel
      profile={profile}
      messages={messages}
      apiBaseUrl="https://api.example.test"
    />,
  );
  expect(await screen.findByText('95.25')).toBeVisible();
  expect(screen.getAllByText('ج.م')[0]).toBeVisible();
  expect(screen.getByText('شراء محاضرة')).toBeVisible();
  expect(screen.getByText('-30.25')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByText('شحن المحفظة')).toBeVisible();
  expect(screen.getByText('+125.50')).toBeVisible();
  expect(fetchWallet.mock.lastCall?.[0]).toMatchObject({
    url: 'https://api.example.test/student/wallet',
    credentials: 'include',
    cache: 'no-store',
  });
});

it('keeps a failed read distinct from zero and lets the Student retry', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({ balancePiasters: 0, activity: [] }),
      ),
  );
  render(<StudentWalletPanel profile={profile} messages={messages} />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    messages.studentHome.wallet.loadError,
  );
  expect(screen.queryByText('0')).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: messages.workspace.retryCta }),
  );
  expect(await screen.findByText('0')).toBeVisible();
});

const rechargeCode = 'RC-ABCDE-FGHJK-LMNPQ-RSTUV';
const emptyWallet = { balancePiasters: 0, activity: [] };

const transactionId = '550e8400-e29b-41d4-a716-446655440002';

it('shows the Lecture Entitlement and receipt in Wallet activity after the Student returns', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({
      balancePiasters: 1995,
      access: {
        lectureIds: ['550e8400-e29b-41d4-a716-446655440004'],
        lectureExpiresAt: {
          '550e8400-e29b-41d4-a716-446655440004': '2027-06-30T21:00:00.000Z',
        },
        packageIds: [],
      },
      activity: [
        {
          transactionId,
          postedAt: '2026-12-19T10:00:00.000Z',
          amountPiasters: -3005,
          descriptionAr: 'السرعة',
          purchase: {
            id: '550e8400-e29b-41d4-a716-446655440003',
            status: 'COMPLETED',
            lectureId: '550e8400-e29b-41d4-a716-446655440004',
            entitlementId: '550e8400-e29b-41d4-a716-446655440005',
          },
        },
      ],
    }),
  );
  render(<StudentWalletPanel messages={messages} profile={profile} />);
  expect(await screen.findByText('شراء محاضرة السرعة')).toBeVisible();
  expect(screen.getByText('-30.05')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByText('إيصال الشراء')).toBeVisible();
  expect(
    screen.getByText(/ينتهي الوصول/).querySelector('time'),
  ).toHaveAttribute('datetime', '2027-06-30T21:00:00.000Z');
  expect(
    screen.getByText('لديك صلاحية الوصول إلى هذه المحاضرة.'),
  ).toBeVisible();
  expect(screen.getByText(transactionId)).toBeVisible();
});
it('links the Wallet credit to the refunded receipt and keeps independent access visible', async () => {
  const lectureId = '550e8400-e29b-41d4-a716-446655440004';
  const creditId = '550e8400-e29b-41d4-a716-446655440006';
  vi.stubGlobal('fetch', async () =>
    Response.json({
      balancePiasters: 5000,
      access: { lectureIds: [lectureId], packageIds: [] },
      activity: [
        {
          transactionId: creditId,
          refundOfTransactionId: transactionId,
          postedAt: '2026-12-20T10:00:00.000Z',
          amountPiasters: 3005,
          descriptionAr: 'السرعة',
        },
        {
          transactionId,
          postedAt: '2026-12-19T10:00:00.000Z',
          amountPiasters: -3005,
          descriptionAr: 'السرعة',
          purchase: {
            id: '550e8400-e29b-41d4-a716-446655440003',
            status: 'REFUNDED',
            lectureId,
            entitlementId: '550e8400-e29b-41d4-a716-446655440005',
          },
        },
      ],
    }),
  );
  render(<StudentWalletPanel messages={messages} profile={profile} />);
  expect(await screen.findByText('استرداد قيمة السرعة')).toBeVisible();
  const [credit, sale] = screen.getAllByRole('listitem');
  assert(credit && sale, 'Expected both the Refund and the original Purchase');
  expect(within(credit).getByText('إيصال الاسترداد')).toBeVisible();
  expect(within(credit).getByText(transactionId)).toBeVisible();
  expect(within(credit).getByText(creditId)).toBeVisible();
  expect(within(credit).getByText('+30.05')).toHaveAttribute('dir', 'ltr');
  expect(within(sale).getByText('إيصال الشراء')).toBeVisible();
  expect(within(sale).getByText('تم ردّ المبلغ إلى المحفظة')).toBeVisible();
  expect(within(sale).getByText('-30.05')).toBeVisible();
  expect(
    screen.getByText('لديك صلاحية الوصول إلى هذه المحاضرة.'),
  ).toBeVisible();
});

const toppedUpWallet = {
  balancePiasters: 12550,
  activity: [
    {
      transactionId,
      postedAt: '2026-12-19T10:00:00.000Z',
      descriptionAr: 'شحن المحفظة بكود شحن',
      amountPiasters: 12550,
      topUpMethod: 'RECHARGE_CODE',
    },
  ],
};
const verification = { profileId: profile.id, phone: profile.phone };

it('resumes the entered Recharge Code once after WhatsApp verification and shows the RTL receipt on reload', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json(emptyWallet))
    .mockResolvedValueOnce(
      Response.json({ ...verification, phoneVerified: false }),
    )
    .mockResolvedValueOnce(
      Response.json({ ...verification, phoneVerified: true }),
    )
    .mockResolvedValueOnce(Response.json(toppedUpWallet, { status: 201 }))
    .mockResolvedValueOnce(Response.json(toppedUpWallet));
  vi.stubGlobal('fetch', api);
  const onPhoneVerified = vi.fn();
  const view = render(
    <StudentWalletPanel
      messages={messages}
      profile={profile}
      onPhoneVerified={onPhoneVerified}
    />,
  );
  const input = await screen.findByLabelText('كود الشحن');
  expect(input).toHaveAttribute('dir', 'ltr');
  fireEvent.click(screen.getByText('سجل الحركات'));
  fireEvent.change(input, { target: { value: rechargeCode } });
  fireEvent.click(screen.getByRole('button', { name: 'اشحن بالكود' }));
  fireEvent.click(screen.getByText('إلغاء'));
  expect(screen.getByLabelText('كود الشحن')).toHaveValue(rechargeCode);
  expect(api).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'اشحن بالكود' }));
  fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  fireEvent.change(await screen.findByLabelText('رمز التحقق'), {
    target: { value: '123456' },
  });
  expect(api).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText('تأكيد ومتابعة'));
  expect(await screen.findByText('125.50')).toBeVisible();
  expect(screen.getByLabelText('كود الشحن')).toHaveValue('');
  expect(onPhoneVerified).toHaveBeenCalledOnce();
  expect(api).toHaveBeenCalledTimes(4);
  const request = api.mock.calls[3]![0] as Request;
  expect(request).toMatchObject({
    url: 'http://localhost:3000/student/recharge-codes/redeem',
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
  });
  expect(await request.json()).toEqual({ code: rechargeCode });
  const checkReceipt = () => {
    expect(screen.getByRole('listitem')).toHaveTextContent(
      'شحن المحفظة بكود شحن',
    );
    expect(screen.getByText('+125.50')).toBeVisible();
    expect(screen.getByText('إيصال الشحن')).toBeVisible();
    expect(screen.getByText(transactionId)).toHaveAttribute('dir', 'ltr');
    expect(screen.getByRole('region', { name: 'المحفظة' })).toHaveAttribute(
      'dir',
      'rtl',
    );
  };
  checkReceipt();
  view.unmount();
  render(
    <StudentWalletPanel
      messages={messages}
      profile={{ ...profile, phoneVerified: true }}
    />,
  );
  expect(await screen.findByText('125.50')).toBeVisible();
  checkReceipt();
});

it('shows a rejected code without a second OTP or a change in balance', async () => {
  const message = 'استُخدم كود الشحن من قبل.';
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json(emptyWallet))
    .mockResolvedValueOnce(
      Response.json(
        { code: 'RECHARGE_CODE_REDEEMED', message: 'Already redeemed' },
        { status: 409 },
      ),
    );
  vi.stubGlobal('fetch', api);
  render(
    <StudentWalletPanel
      messages={messages}
      profile={{ ...profile, phoneVerified: true }}
    />,
  );
  fireEvent.change(await screen.findByLabelText('كود الشحن'), {
    target: { value: rechargeCode },
  });
  fireEvent.click(screen.getByRole('button', { name: 'اشحن بالكود' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.getByText('0')).toBeVisible();
  expect(screen.queryByRole('listitem')).toBeNull();
  expect(screen.getByLabelText('كود الشحن')).toHaveValue(rechargeCode);
  expect(api).toHaveBeenCalledTimes(2);
});

it('discards a late WhatsApp confirmation after cancelling and entering another Recharge Code', async () => {
  const confirmation = Promise.withResolvers<Response>();
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json(emptyWallet))
    .mockResolvedValueOnce(
      Response.json({ ...verification, phoneVerified: false }),
    )
    .mockReturnValueOnce(confirmation.promise);
  vi.stubGlobal('fetch', api);
  render(<StudentWalletPanel messages={messages} profile={profile} />);
  const start = async (value: string) => {
    fireEvent.change(await screen.findByLabelText('كود الشحن'), {
      target: { value },
    });
    fireEvent.click(screen.getByRole('button', { name: 'اشحن بالكود' }));
  };
  await start(rechargeCode);
  fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  fireEvent.change(await screen.findByLabelText('رمز التحقق'), {
    target: { value: '123456' },
  });
  fireEvent.click(screen.getByText('تأكيد ومتابعة'));
  await waitFor(() => expect(api).toHaveBeenCalledTimes(3));
  fireEvent.click(screen.getByText('إلغاء'));
  await start('RC-ABCDE-FGHJK-LMNPQ-RT456');
  await act(async () => {
    confirmation.resolve(
      Response.json({ ...verification, phoneVerified: true }),
    );
  });
  expect(api).toHaveBeenCalledTimes(3);
  expect(screen.getByText('إرسال الرمز عبر واتساب')).toBeVisible();
  expect(screen.getByText('0')).toBeVisible();
});

it('lets the Student reload the receipt after a lost response without retrying the redemption', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json(emptyWallet))
    .mockRejectedValueOnce(new Error('connection lost'))
    .mockResolvedValueOnce(Response.json(toppedUpWallet));
  vi.stubGlobal('fetch', api);
  render(
    <StudentWalletPanel
      messages={messages}
      profile={{ ...profile, phoneVerified: true }}
    />,
  );
  fireEvent.change(await screen.findByLabelText('كود الشحن'), {
    target: { value: rechargeCode },
  });
  fireEvent.click(screen.getByRole('button', { name: 'اشحن بالكود' }));
  fireEvent.click(await screen.findByRole('button', { name: 'تحديث المحفظة' }));
  expect(await screen.findByText('125.50')).toBeVisible();
  expect(screen.getByText('إيصال الشحن')).toBeVisible();
  expect(
    api.mock.calls.map(([request]) => (request as Request).method),
  ).toEqual(['GET', 'POST', 'GET']);
});

it('starts a kiosk Top-Up in piasters after verification, then reads payment status and the receipt from the Wallet', async () => {
  const checkoutUrl =
    'https://accept.paymob.com/unifiedcheckout/?publicKey=pk_test_public&clientSecret=csk_test_checkout';
  const topUp = {
    id: '550e8400-e29b-41d4-a716-446655440003',
    createdAt: '2026-12-19T09:00:00.000Z',
    expiresAt: '2026-12-22T09:00:00.000Z',
    amountPiasters: 12550,
    method: 'KIOSK',
  };
  const pending = { ...topUp, status: 'PENDING', checkoutUrl };
  const api = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ ...emptyWallet, topUpMethods: ['CARD', 'KIOSK'] }),
    )
    .mockResolvedValueOnce(
      Response.json({ ...verification, phoneVerified: true }),
    )
    .mockResolvedValueOnce(Response.json(pending, { status: 201 }))
    .mockResolvedValueOnce(Response.json({ ...emptyWallet, topUps: [pending] }))
    .mockResolvedValueOnce(
      Response.json({
        balancePiasters: 12550,
        activity: [
          {
            transactionId,
            postedAt: '2026-12-19T10:00:00.000Z',
            amountPiasters: 12550,
            descriptionAr: 'شحن المحفظة عبر باي موب',
          },
        ],
        topUps: [
          { ...topUp, status: 'PAID', transactionId },
          {
            ...topUp,
            id: '550e8400-e29b-41d4-a716-446655440004',
            method: 'CARD',
            status: 'FAILED',
          },
          {
            ...topUp,
            id: '550e8400-e29b-41d4-a716-446655440005',
            method: 'MOBILE_WALLET',
            status: 'EXPIRED',
          },
        ],
      }),
    );
  vi.stubGlobal('fetch', api);
  const first = render(
    <StudentWalletPanel messages={messages} profile={profile} />,
  );
  const amount = await screen.findByLabelText('المبلغ بالجنيه');
  expect(screen.queryByRole('option', { name: 'محفظة هاتف محمول' })).toBeNull();
  const start = screen.getByRole('button', { name: 'ابدأ الشحن' });
  for (const value of ['0', '-1', '1.005']) {
    fireEvent.change(amount, { target: { value } });
    expect(start).toBeDisabled();
  }
  fireEvent.change(amount, { target: { value: '١٢٥٫٥٠' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'طريقة الدفع' }), {
    target: { value: 'KIOSK' },
  });
  fireEvent.click(start);
  expect(api).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  expect(await screen.findByText('بانتظار الدفع')).toBeVisible();
  const request = api.mock.calls[2]![0] as Request;
  expect(request.url).toMatch(/\/student\/top-ups$/);
  expect(await request.json()).toEqual({
    method: 'KIOSK',
    amountPiasters: 12550,
  });
  expect(screen.getByText(/رقم الدفع/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'متابعة الدفع' })).toBeEnabled();
  expect(screen.getByText('0')).toBeVisible();
  first.unmount();
  render(
    <StudentWalletPanel
      messages={messages}
      profile={{ ...profile, phoneVerified: true }}
    />,
  );
  expect(await screen.findByText('بانتظار الدفع')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'تحديث المحفظة' }));
  expect(await screen.findByText('تم الدفع')).toBeVisible();
  expect(screen.getByText('فشل الدفع')).toBeVisible();
  expect(screen.getByText('انتهت مهلة الدفع')).toBeVisible();
  expect(screen.getByText('إيصال الشحن')).toBeVisible();
  expect(screen.getByText(transactionId)).toHaveAttribute('dir', 'ltr');
  expect(screen.getByText('+125.50')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'متابعة الدفع' })).toBeNull();
});

it('rechecks a cached checkout and resumes only the same pending Top-Up after fresh verification', async () => {
  const pending = {
    id: '550e8400-e29b-41d4-a716-446655440003',
    createdAt: '2026-12-19T09:00:00.000Z',
    expiresAt: '2026-12-22T09:00:00.000Z',
    amountPiasters: 12550,
    method: 'CARD',
    status: 'PENDING',
  };
  const checkoutUrl = 'https://accept.paymob.com/unifiedcheckout/?new';
  const assign = vi.fn();
  vi.stubGlobal('location', { assign });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          ...emptyWallet,
          topUps: [
            { ...pending, checkoutUrl: 'https://accept.paymob.com/old' },
          ],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ ...emptyWallet, topUps: [pending] }),
      )
      .mockResolvedValueOnce(
        Response.json({ ...verification, phoneVerified: false }),
      )
      .mockResolvedValueOnce(
        Response.json({ ...verification, phoneVerified: true }),
      )
      .mockResolvedValueOnce(
        Response.json({
          ...emptyWallet,
          topUps: [{ ...pending, checkoutUrl }],
        }),
      ),
  );
  render(
    <StudentWalletPanel
      messages={messages}
      profile={{ ...profile, phoneVerified: true }}
    />,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'متابعة الدفع' }));
  fireEvent.click(
    await screen.findByRole('button', { name: 'توثيق رقم الهاتف' }),
  );
  fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  fireEvent.change(await screen.findByLabelText('رمز التحقق'), {
    target: { value: '123456' },
  });
  expect(assign).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('تأكيد ومتابعة'));
  await waitFor(() => expect(assign).toHaveBeenCalledWith(checkoutUrl));
});
