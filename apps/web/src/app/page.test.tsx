import {
  cloneElement,
  isValidElement,
  Suspense,
  type ReactElement,
  type ReactNode,
} from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import type { CurrentSessionResult } from '@/lib/api/auth';
import type { SystemHealthResult } from '@/lib/api/health';

const mockFetchSystemHealth = vi.fn<() => Promise<SystemHealthResult>>();
const mockFetchCurrentSession = vi.fn<() => Promise<CurrentSessionResult>>();

vi.mock('@/lib/api/health', () => ({
  fetchSystemHealth: () => mockFetchSystemHealth(),
}));

vi.mock('@/lib/api/auth', () => ({
  fetchCurrentSession: () => mockFetchCurrentSession(),
  signOutSession: async () => ({ ok: true }),
  getGoogleSignInUrl: (options?: { returnTo?: string }) =>
    options?.returnTo
      ? `http://localhost:3000/auth/google?returnTo=${encodeURIComponent(options.returnTo)}`
      : 'http://localhost:3000/auth/google',
}));

interface LandingSlotProps {
  healthSlot: ReactNode;
}

interface SuspenseProps {
  fallback: ReactNode;
  children: ReactElement<Record<string, unknown>>;
}

async function renderHomePageWithResolvedHealth(): Promise<void> {
  const { default: HomePage } = await import('./page');
  const pageElement = HomePage() as ReactElement<LandingSlotProps>;
  const suspenseElement = pageElement.props
    .healthSlot as ReactElement<SuspenseProps>;
  const asyncChild = suspenseElement.props.children;
  const asyncComponent = asyncChild.type as (
    props: Record<string, unknown>,
  ) => Promise<ReactElement>;
  const resolvedHealthPanel = await asyncComponent(asyncChild.props);

  render(cloneElement(pageElement, { healthSlot: resolvedHealthPanel }));
}

describe('HomePage (SSR landing page seam)', () => {
  const messages = getMessages('ar');

  beforeEach(() => {
    mockFetchSystemHealth.mockReset();
    mockFetchCurrentSession.mockReset();
    mockFetchCurrentSession.mockResolvedValue({ state: 'unauthenticated' });
  });

  it('renders static Arabic RTL landing shell synchronously with a Suspense fallback', async () => {
    const { default: HomePage } = await import('./page');
    const pageElement = HomePage() as ReactElement<LandingSlotProps>;

    expect(pageElement).not.toBeInstanceOf(Promise);
    expect(mockFetchSystemHealth).not.toHaveBeenCalled();

    const suspenseElement = pageElement.props.healthSlot;
    expect(isValidElement(suspenseElement)).toBe(true);
    if (!isValidElement<SuspenseProps>(suspenseElement)) {
      throw new Error('Expected healthSlot to be a Suspense element');
    }
    expect(suspenseElement.type).toBe(Suspense);

    render(
      cloneElement(pageElement, {
        healthSlot: suspenseElement.props.fallback,
      }),
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      messages.hero.headline,
    );
    const statusRegion = screen.getByRole('status');
    expect(statusRegion).toHaveAttribute('aria-busy', 'true');
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.states.loading.badge,
    );
  });

  it('renders Arabic RTL landing copy from i18n and live healthy API/DB status', async () => {
    mockFetchSystemHealth.mockResolvedValueOnce({
      state: 'ok',
      health: {
        status: 'ok',
        database: 'up',
        timestamp: '2026-11-30T12:00:00.000Z',
      },
    });

    await renderHomePageWithResolvedHealth();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      messages.hero.headline,
    );
    expect(screen.getByText(messages.brand.name)).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: messages.hero.gradeLabel }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('link', {
        name: messages.auth.signInWithGoogleCta,
      }),
    ).toBeInTheDocument();

    const statusRegion = screen.getByRole('status');
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.states.ok.badge,
    );
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.states.ok.apiStatus,
    );
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.databaseStates.up,
    );
    expect(statusRegion).toHaveTextContent('GET /health');
  });

  it('displays degraded status gracefully when database is down (HTTP 503)', async () => {
    mockFetchSystemHealth.mockResolvedValueOnce({
      state: 'degraded',
      health: {
        status: 'degraded',
        database: 'down',
        timestamp: '2026-11-30T12:05:00.000Z',
      },
    });

    await renderHomePageWithResolvedHealth();

    const statusRegion = screen.getByRole('status');
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.states.degraded.badge,
    );
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.states.degraded.headlineDatabaseDown,
    );
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.databaseStates.down,
    );
  });

  it('reads health.database directly when API is degraded but database is up', async () => {
    mockFetchSystemHealth.mockResolvedValueOnce({
      state: 'degraded',
      health: {
        status: 'degraded',
        database: 'up',
        timestamp: '2026-11-30T12:07:00.000Z',
      },
    });

    await renderHomePageWithResolvedHealth();

    const statusRegion = screen.getByRole('status');
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.states.degraded.badge,
    );
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.states.degraded.headlineDatabaseUp,
    );
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.databaseStates.up,
    );
  });

  it('displays unreachable status gracefully without throwing when API is offline', async () => {
    mockFetchSystemHealth.mockResolvedValueOnce({
      state: 'unreachable',
      reason: 'network_error',
    });

    await renderHomePageWithResolvedHealth();

    const statusRegion = screen.getByRole('status');
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.states.unreachable.badge,
    );
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.states.unreachable.reasons.network_error,
    );
    expect(statusRegion).toHaveTextContent(
      messages.systemHealth.databaseStates.unknown,
    );
  });

  it('swaps the active glossary channel when a student selects another term', async () => {
    mockFetchSystemHealth.mockResolvedValueOnce({
      state: 'ok',
      health: {
        status: 'ok',
        database: 'up',
        timestamp: '2026-11-30T12:00:00.000Z',
      },
    });

    await renderHomePageWithResolvedHealth();

    const packageTab = screen.getByRole('tab', { name: /باقة/ });
    fireEvent.click(packageTab);

    expect(packageTab).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel');
    const packageItem = messages.glossary.items.find(
      (item) => item.id === 'package',
    );
    if (packageItem === undefined) {
      throw new Error('Expected glossary package item to exist');
    }
    expect(panel).toHaveTextContent(packageItem.definition);
  });
});
