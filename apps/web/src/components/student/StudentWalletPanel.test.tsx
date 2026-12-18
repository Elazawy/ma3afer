import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import { StudentWalletPanel } from './StudentWalletPanel';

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
      messages={messages}
      apiBaseUrl="https://api.example.test"
    />,
  );
  expect(await screen.findByText('0')).toBeVisible();
  expect(screen.getByText('لا توجد حركات في محفظتك حتى الآن.')).toBeVisible();
  first.unmount();

  render(
    <StudentWalletPanel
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
  render(<StudentWalletPanel messages={messages} />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    messages.studentHome.wallet.loadError,
  );
  expect(screen.queryByText('0')).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: messages.workspace.retryCta }),
  );
  expect(await screen.findByText('0')).toBeVisible();
});
