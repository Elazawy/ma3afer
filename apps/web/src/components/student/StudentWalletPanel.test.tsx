import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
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

it('resumes the entered Recharge Code once after WhatsApp verification and shows the RTL receipt on reload', async () => {
  const transactionId = '550e8400-e29b-41d4-a716-446655440002';
  const wallet = {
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
  const api = vi
    .fn()
    .mockResolvedValueOnce(Response.json(emptyWallet))
    .mockResolvedValueOnce(
      Response.json({ ...verification, phoneVerified: false }),
    )
    .mockResolvedValueOnce(
      Response.json({ ...verification, phoneVerified: true }),
    )
    .mockResolvedValueOnce(Response.json(wallet, { status: 201 }))
    .mockResolvedValueOnce(Response.json(wallet));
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
        { code: 'RECHARGE_CODE_REDEEMED', message },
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
