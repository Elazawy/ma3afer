import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type {
  DeviceListFetchResult,
  SelfRemoveDeviceResult,
} from '@/lib/api/devices';
import { DevicesSettingsView } from './DevicesSettingsView';

const mockReplace = vi.fn();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();
const mockFetchRegisteredDevices =
  vi.fn<() => Promise<DeviceListFetchResult>>();
const mockRemoveRegisteredDevice =
  vi.fn<() => Promise<SelfRemoveDeviceResult>>();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
}));

vi.mock('@/lib/api/devices', () => ({
  fetchRegisteredDevices: () => mockFetchRegisteredDevices(),
  removeRegisteredDevice: (...args: unknown[]) =>
    (
      mockRemoveRegisteredDevice as (
        ...a: unknown[]
      ) => Promise<SelfRemoveDeviceResult>
    )(...args),
}));

describe('DevicesSettingsView', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    mockReplace.mockReset();
    mockFetchCurrentSession.mockReset();
    mockFetchRegisteredDevices.mockReset();
    mockRemoveRegisteredDevice.mockReset();

    mockFetchCurrentSession.mockResolvedValue({
      state: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'student@mo3afer.com',
        displayName: 'طالب',
        avatarUrl: null,
        role: 'STUDENT',
        onboardingCompleted: true,
        teacherApplicationStatus: null,
      },
    });
  });

  it('renders active devices, allows inline-confirmed self-removal, and shows cooldown message when locked', async () => {
    mockFetchRegisteredDevices
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          exempt: false,
          maxDevices: 2,
          devices: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              label: 'Chrome · Windows',
              userAgent: 'Mozilla/5.0',
              lastActiveAt: '2026-12-11T10:00:00.000Z',
              createdAt: '2026-12-10T10:00:00.000Z',
              isCurrent: true,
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
        },
      })
      .mockResolvedValueOnce({
        state: 'ok',
        data: {
          exempt: false,
          maxDevices: 2,
          devices: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              label: 'Chrome · Windows',
              userAgent: 'Mozilla/5.0',
              lastActiveAt: '2026-12-11T10:00:00.000Z',
              createdAt: '2026-12-10T10:00:00.000Z',
              isCurrent: true,
            },
          ],
          canSelfRemove: false,
          lastSelfRemovedAt: '2026-12-11T10:05:00.000Z',
          nextSelfRemovalAvailableAt: '2027-01-10T10:05:00.000Z',
        },
      });

    mockRemoveRegisteredDevice.mockResolvedValueOnce({
      ok: true,
      data: {
        ok: true,
        removedDeviceId: '22222222-2222-4222-8222-222222222222',
        removedCurrentDevice: false,
        lastSelfRemovedAt: '2026-12-11T10:05:00.000Z',
        nextSelfRemovalAvailableAt: '2027-01-10T10:05:00.000Z',
      },
    });

    render(<DevicesSettingsView messages={messages} />);

    expect(await screen.findByText('Chrome · Windows')).toBeInTheDocument();
    expect(screen.getByText('Safari · iPhone')).toBeInTheDocument();
    expect(
      screen.getByText(messages.devicesSettings.currentDeviceBadge),
    ).toBeInTheDocument();

    const removeButtons = screen.getAllByRole('button', {
      name: messages.devicesSettings.removeButton,
    });
    fireEvent.click(removeButtons[1]!);

    fireEvent.click(
      screen.getByRole('button', {
        name: messages.devicesSettings.confirmRemoveAction,
      }),
    );

    await waitFor(() => {
      expect(mockRemoveRegisteredDevice).toHaveBeenCalledWith(
        '22222222-2222-4222-8222-222222222222',
        { baseUrl: undefined },
      );
    });

    expect(
      await screen.findByText(messages.devicesSettings.cooldownActiveTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(messages.devicesSettings.cooldownActiveBody),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: messages.devicesSettings.removeButton,
      }),
    ).toBeDisabled();
  });
});
