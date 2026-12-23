import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { VerifiedPhoneAction } from './VerifiedPhoneAction';

const messages = getMessages('ar');
const profileId = '550e8400-e29b-41d4-a716-446655440001';
const phone = '+201012345678';
afterEach(() => vi.unstubAllGlobals());

it('sends only on request and resumes the selected Purchase once after retry in RTL', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ profileId, phone, phoneVerified: false }),
    )
    .mockResolvedValueOnce(
      Response.json({ code: 'PHONE_CODE_INVALID' }, { status: 400 }),
    )
    .mockResolvedValueOnce(
      Response.json({ profileId, phone, phoneVerified: true }),
    );
  vi.stubGlobal('fetch', api);
  const buy = vi.fn();
  render(
    <VerifiedPhoneAction
      messages={messages}
      profile={{ id: profileId, phone, phoneVerified: false }}
      onContinue={() => buy('lecture-1')}
    >
      شراء المحاضرة
    </VerifiedPhoneAction>,
  );
  fireEvent.click(screen.getByText('شراء المحاضرة'));
  expect(screen.getByRole('form')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText(phone)).toHaveAttribute('dir', 'ltr');
  expect(api).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  const input = await screen.findByLabelText('رمز التحقق');
  expect(api.mock.calls[0]![0]).toMatchObject({
    url: 'http://localhost:3000/student/phone-verification/request',
    credentials: 'include',
  });
  fireEvent.change(input, { target: { value: '000000' } });
  fireEvent.click(screen.getByText('تأكيد ومتابعة'));
  expect(await screen.findByRole('alert')).toHaveTextContent('غير صحيح');
  expect(buy).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: '٠١٢٣٤٥' } });
  fireEvent.click(screen.getByText('تأكيد ومتابعة'));
  await waitFor(() => expect(buy).toHaveBeenCalledWith('lecture-1'));
  expect(buy).toHaveBeenCalledTimes(1);
  expect(await (api.mock.calls[2]![0] as Request).json()).toEqual({
    code: '012345',
  });
  expect(screen.queryByRole('form')).toBeNull();
  fireEvent.click(screen.getByText('شراء المحاضرة'));
  expect(buy).toHaveBeenCalledTimes(2);
  expect(api).toHaveBeenCalledTimes(3);
});

it('does not resume a dismissed redemption when confirmation completes after navigation', async () => {
  const confirmation = Promise.withResolvers<Response>();
  const api = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ profileId, phone, phoneVerified: false }),
    )
    .mockReturnValueOnce(confirmation.promise);
  vi.stubGlobal('fetch', api);
  const redeem = vi.fn();
  const view = render(
    <VerifiedPhoneAction
      messages={messages}
      profile={{ id: profileId, phone, phoneVerified: false }}
      onContinue={redeem}
    >
      استبدال الكود
    </VerifiedPhoneAction>,
  );
  fireEvent.click(screen.getByText('استبدال الكود'));
  fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  fireEvent.change(await screen.findByLabelText('رمز التحقق'), {
    target: { value: '123456' },
  });
  fireEvent.click(screen.getByText('تأكيد ومتابعة'));
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  view.unmount();
  await act(async () => {
    confirmation.resolve(
      Response.json({ profileId, phone, phoneVerified: true }),
    );
  });
  expect(redeem).not.toHaveBeenCalled();
});

it('lets a verified Student continue to a Top-Up without sending another code', () => {
  const api = vi.fn();
  vi.stubGlobal('fetch', api);
  const topUp = vi.fn();
  render(
    <VerifiedPhoneAction
      messages={messages}
      profile={{ id: profileId, phone, phoneVerified: true }}
      onContinue={topUp}
    >
      شحن المحفظة
    </VerifiedPhoneAction>,
  );
  fireEvent.click(screen.getByText('شحن المحفظة'));
  expect(topUp).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('form')).toBeNull();
  expect(api).not.toHaveBeenCalled();
});

it('returns to the send step when WhatsApp cannot deliver a replacement', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ profileId, phone, phoneVerified: false }),
      )
      .mockResolvedValueOnce(
        Response.json({ code: 'PHONE_DELIVERY_FAILED' }, { status: 503 }),
      ),
  );
  render(
    <VerifiedPhoneAction
      messages={messages}
      profile={{ id: profileId, phone, phoneVerified: false }}
      onContinue={vi.fn()}
    >
      شحن المحفظة
    </VerifiedPhoneAction>,
  );
  fireEvent.click(screen.getByText('شحن المحفظة'));
  fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  fireEvent.click(await screen.findByText('إعادة الإرسال'));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.queryByLabelText('رمز التحقق')).toBeNull();
  expect(screen.getByText('إرسال الرمز عبر واتساب')).toBeEnabled();
});

it('does not resume a Purchase for another signed-in Student sharing the same phone', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValueOnce(
      Response.json({
        profileId: '550e8400-e29b-41d4-a716-446655440099',
        phone,
        phoneVerified: true,
      }),
    ),
  );
  const buy = vi.fn();
  render(
    <VerifiedPhoneAction
      messages={messages}
      profile={{ id: profileId, phone, phoneVerified: false }}
      onContinue={buy}
    >
      شراء المحاضرة
    </VerifiedPhoneAction>,
  );
  fireEvent.click(screen.getByText('شراء المحاضرة'));
  fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(buy).not.toHaveBeenCalled();
});

it('shows the corrected number on resend and resumes the blocked action only after fresh verification', async () => {
  const corrected = '+201112345678';
  const api = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ profileId, phone, phoneVerified: false }),
    )
    .mockResolvedValueOnce(
      Response.json({ code: 'PHONE_ALREADY_CLAIMED' }, { status: 409 }),
    )
    .mockResolvedValueOnce(
      Response.json({ profileId, phone: corrected, phoneVerified: false }),
    )
    .mockResolvedValueOnce(
      Response.json({ profileId, phone: corrected, phoneVerified: true }),
    );
  vi.stubGlobal('fetch', api);
  const redeem = vi.fn();
  render(
    <VerifiedPhoneAction
      messages={messages}
      profile={{ id: profileId, phone, phoneVerified: false }}
      onContinue={redeem}
    >
      استبدال الكود
    </VerifiedPhoneAction>,
  );
  fireEvent.click(screen.getByText('استبدال الكود'));
  fireEvent.click(screen.getByText('إرسال الرمز عبر واتساب'));
  fireEvent.change(await screen.findByLabelText('رمز التحقق'), {
    target: { value: '123456' },
  });
  fireEvent.click(screen.getByText('تأكيد ومتابعة'));
  expect(await screen.findByRole('alert')).toHaveTextContent('الدعم');
  fireEvent.click(screen.getByText('إعادة الإرسال'));
  expect(await screen.findByText(corrected)).toBeVisible();
  expect(redeem).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('رمز التحقق'), {
    target: { value: '234567' },
  });
  fireEvent.click(screen.getByText('تأكيد ومتابعة'));
  await waitFor(() => expect(redeem).toHaveBeenCalledTimes(1));
});
