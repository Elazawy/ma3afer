import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import type {
  DeviceLimitStatusResult,
  SelfRemoveDeviceResult,
} from '@/lib/api/devices';
import { BlockedDevicesView } from './BlockedDevicesView';

const mockFetchDeviceLimitStatus =
  vi.fn<() => Promise<DeviceLimitStatusResult>>();
const mockSelfRemoveBlockedDevice =
  vi.fn<() => Promise<SelfRemoveDeviceResult>>();

vi.mock('@/lib/api/device-id', () => ({
  getOrCreateBrowserDeviceId: () => '33333333-3333-4333-8333-333333333333',
}));

vi.mock('@/lib/api/devices', () => ({
  fetchDeviceLimitStatus: () => mockFetchDeviceLimitStatus(),
  selfRemoveBlockedDevice: (...args: unknown[]) =>
    (
      mockSelfRemoveBlockedDevice as (
        ...a: unknown[]
      ) => Promise<SelfRemoveDeviceResult>
    )(...args),
}));

describe('BlockedDevicesView', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    mockFetchDeviceLimitStatus.mockReset();
    mockSelfRemoveBlockedDevice.mockReset();
  });

  it('lists the 2 active devices and frees a slot on self-removal with sign-in CTA', async () => {
    mockFetchDeviceLimitStatus
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          code: 'DEVICE_LIMIT_REACHED',
          message: 'تم الوصول إلى الحد الأقصى',
          maxDevices: 2,
          activeDevices: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              label: 'Chrome · Windows',
              userAgent: 'Mozilla/5.0',
              lastActiveAt: '2026-12-11T10:00:00.000Z',
              createdAt: '2026-12-10T10:00:00.000Z',
              isCurrent: false,
            },
            {
              id: '22222222-2222-4222-8222-222222222222',
              label: 'Safari · iPhone',
              userAgent: 'Mozilla/5.0',
              lastActiveAt: '2026-12-10T10:00:00.000Z',
              createdAt: '2026-12-09T10:00:00.000Z',
              isCurrent: false,
            },
          ],
          canSelfRemove: true,
          lastSelfRemovedAt: null,
          nextSelfRemovalAvailableAt: null,
          canSignInNow: false,
        },
      })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          code: 'DEVICE_LIMIT_REACHED',
          message: 'تم الوصول إلى الحد الأقصى',
          maxDevices: 2,
          activeDevices: [
            {
              id: '22222222-2222-4222-8222-222222222222',
              label: 'Safari · iPhone',
              userAgent: 'Mozilla/5.0',
              lastActiveAt: '2026-12-10T10:00:00.000Z',
              createdAt: '2026-12-09T10:00:00.000Z',
              isCurrent: false,
            },
          ],
          canSelfRemove: false,
          lastSelfRemovedAt: '2026-12-11T10:05:00.000Z',
          nextSelfRemovalAvailableAt: '2027-01-10T10:05:00.000Z',
          canSignInNow: true,
        },
      });

    mockSelfRemoveBlockedDevice.mockResolvedValueOnce({
      ok: true,
      data: {
        ok: true,
        removedDeviceId: '11111111-1111-4111-8111-111111111111',
        removedCurrentDevice: false,
        lastSelfRemovedAt: '2026-12-11T10:05:00.000Z',
        nextSelfRemovalAvailableAt: '2027-01-10T10:05:00.000Z',
      },
    });

    render(
      <BlockedDevicesView
        messages={messages}
        apiBaseUrl="https://api.mo3afer.com"
      />,
    );

    expect(await screen.findByText('Chrome · Windows')).toBeInTheDocument();
    expect(screen.getByText('Safari · iPhone')).toBeInTheDocument();

    const removeButtons = screen.getAllByRole('button', {
      name: messages.deviceBlocked.removeDeviceCta,
    });
    fireEvent.click(removeButtons[0]!);
    fireEvent.click(
      screen.getByRole('button', {
        name: messages.deviceBlocked.confirmRemoveAction,
      }),
    );

    await waitFor(() => {
      expect(mockSelfRemoveBlockedDevice).toHaveBeenCalledWith(
        '11111111-1111-4111-8111-111111111111',
        { baseUrl: 'https://api.mo3afer.com' },
      );
    });

    const signInLink = await screen.findByRole('link', {
      name: messages.deviceBlocked.signInNowCta,
    });
    expect(signInLink).toHaveAttribute(
      'href',
      'https://api.mo3afer.com/auth/google?returnTo=%2Fstudent&deviceId=33333333-3333-4333-8333-333333333333',
    );
    expect(
      screen.queryByText(messages.deviceBlocked.cooldownTitle),
    ).not.toBeInTheDocument();
  });

  it('shows Arabic 30-day cooldown explanation directing Student to Admin reset when self-removal is locked', async () => {
    mockFetchDeviceLimitStatus.mockResolvedValueOnce({
      state: 'ok',
      data: {
        code: 'DEVICE_LIMIT_REACHED',
        message: 'تم الوصول إلى الحد الأقصى',
        maxDevices: 2,
        activeDevices: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            label: 'Chrome · Windows',
            userAgent: 'Mozilla/5.0',
            lastActiveAt: '2026-12-11T10:00:00.000Z',
            createdAt: '2026-12-10T10:00:00.000Z',
            isCurrent: false,
          },
          {
            id: '22222222-2222-4222-8222-222222222222',
            label: 'Safari · iPhone',
            userAgent: 'Mozilla/5.0',
            lastActiveAt: '2026-12-10T10:00:00.000Z',
            createdAt: '2026-12-09T10:00:00.000Z',
            isCurrent: false,
          },
        ],
        canSelfRemove: false,
        lastSelfRemovedAt: '2026-12-11T10:05:00.000Z',
        nextSelfRemovalAvailableAt: '2027-01-10T10:05:00.000Z',
        canSignInNow: false,
      },
    });

    render(<BlockedDevicesView messages={messages} />);

    expect(
      await screen.findByText(messages.deviceBlocked.cooldownTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.deviceBlocked.cooldownSupportBody),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: messages.deviceBlocked.removeDeviceCta,
      }),
    ).not.toBeInTheDocument();
  });
});
