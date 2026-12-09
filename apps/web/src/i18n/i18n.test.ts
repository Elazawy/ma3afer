import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOCALE,
  formatLocalizedTimestamp,
  getLocaleDirection,
  getMessages,
  type AppMessages,
} from './index';

function collectLeafStrings(node: unknown, path = ''): Array<[string, string]> {
  if (typeof node === 'string') {
    return [[path, node]];
  }
  if (Array.isArray(node)) {
    return node.flatMap((item, index) =>
      collectLeafStrings(item, `${path}[${index}]`),
    );
  }
  if (node !== null && typeof node === 'object') {
    return Object.entries(node).flatMap(([key, value]) =>
      collectLeafStrings(value, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

describe('i18n catalog', () => {
  it('defaults to Arabic (ar) with right-to-left (rtl) direction', () => {
    expect(DEFAULT_LOCALE).toBe('ar');
    expect(getLocaleDirection(DEFAULT_LOCALE)).toBe('rtl');
  });

  it('provides non-empty Arabic UI copy for every message key', () => {
    const messages = getMessages('ar');
    const leaves = collectLeafStrings(messages);

    expect(leaves.length).toBeGreaterThan(15);
    for (const [key, value] of leaves) {
      expect(
        value.trim().length,
        `Message "${key}" must not be empty`,
      ).toBeGreaterThan(0);
    }
    expect(messages.brand.name).toBe('معافر');
  });

  it('allows non-Arabic message catalogs to satisfy AppMessages without type or component rewrites', () => {
    const englishCatalog: AppMessages = {
      brand: { name: 'Ma3afer', tagline: 'Egyptian General Secondary' },
      metadata: {
        title: 'Ma3afer',
        description: 'Online learning marketplace',
        appleWebAppTitle: 'Ma3afer',
      },
      manifest: {
        name: 'Ma3afer',
        shortName: 'Ma3afer',
        description: 'Mobile-first PWA',
      },
      nav: {
        homeLabel: 'Home',
        accountLabel: 'Account',
        tracksLabel: 'Tracks',
        structureLabel: 'Structure',
        healthLabel: 'System Health',
        statusBadge: 'RTL · PWA',
      },
      hero: {
        headline: 'Structured lectures and packages',
        subheadline: 'Study per lecture or package',
        primaryCta: 'Check status',
        secondaryCta: 'Learn more',
      },
      catalogPreview: {
        sectionTitle: 'Grades',
        sectionSubtitle: 'Organized by Grade and Track',
        grades: [
          { label: '1st Secondary', tracks: 'General', summary: 'Core' },
        ],
      },
      capabilities: {
        sectionTitle: 'How it works',
        sectionSubtitle: 'Built for Egypt',
        items: [
          { term: 'Lecture', title: 'Single unit', description: 'Study' },
        ],
      },
      systemHealth: {
        sectionTitle: 'System Health',
        apiLabel: 'API',
        databaseLabel: 'Database',
        timestampLabel: 'Last checked',
        sourceLabel: 'Endpoint',
        endpointPath: 'GET /health',
        databaseStates: { up: 'Up', down: 'Down', unknown: 'Unknown' },
        states: {
          loading: {
            badge: 'Checking...',
            headline: 'Checking API and database connectivity',
            apiStatus: 'Checking',
            databaseStatus: 'Checking',
          },
          ok: {
            badge: 'Healthy',
            headline: 'All services operational',
            apiStatus: 'Connected',
          },
          degraded: {
            badge: 'Degraded',
            headlineDatabaseDown: 'Database unavailable',
            headlineDatabaseUp: 'API degraded with database up',
            apiStatus: 'Connected',
          },
          unreachable: {
            badge: 'Unreachable',
            apiStatus: 'Unavailable',
            reasons: {
              network_error: 'Network error',
              invalid_response: 'Invalid response',
              unexpected_status: 'Unexpected status',
            },
          },
        },
        timestampUnavailable: 'Unavailable',
      },
      auth: {
        sectionTitle: 'Account Sign-In',
        signedInTitle: 'Active Session',
        loadingMessage: 'Checking session status...',
        unauthenticatedHeadline: 'Sign in with Google',
        unauthenticatedDescription: 'Use your Google account to continue.',
        signInWithGoogleCta: 'Sign in with Google',
        signOutCta: 'Sign out',
        signingOutLabel: 'Signing out...',
        retryCta: 'Retry',
        roleLabel: 'Role',
        onboardingLabel: 'Onboarding',
        roles: {
          STUDENT: 'Student',
          TEACHER: 'Teacher',
          ADMIN: 'Admin',
        },
        onboardingStates: {
          completed: 'Completed',
          pending: 'Pending onboarding',
        },
        badges: {
          guest: 'Guest',
          active: 'Signed in',
          loading: 'Checking',
          error: 'Unavailable',
        },
        errors: {
          googleCancelled: 'Google sign-in was cancelled.',
          networkError: 'Could not reach the auth API.',
          unexpectedError: 'Unexpected auth response.',
          signOutFailed: 'Could not sign out.',
        },
      },
      glossary: {
        sectionTitle: 'Glossary',
        hint: 'Pick a term',
        activeLabel: 'Active',
        items: [
          {
            id: 'lecture',
            term: 'Lecture',
            title: 'Learning unit',
            definition: 'Protected video, PDF, and quiz.',
          },
        ],
      },
      footer: {
        note: 'Ma3afer',
        contractNote: 'OpenAPI wired',
      },
      errors: {
        notFound: {
          code: '404',
          badge: 'Not Found',
          title: 'Page not found',
          description: 'Return home',
          backHomeCta: 'Back home',
        },
        globalError: {
          code: '500',
          badge: 'Error',
          title: 'Something went wrong',
          description: 'Try again',
          retryCta: 'Retry',
          backHomeCta: 'Back home',
        },
      },
    };

    expect(englishCatalog.brand.name).toBe('Ma3afer');
  });

  it('formats ISO timestamps in Cairo timezone and returns null for invalid dates', () => {
    const formatted = formatLocalizedTimestamp('2026-11-30T12:00:00.000Z');
    expect(formatted).not.toBeNull();
    expect(formatted).toContain('٢:٠٠');
    expect(formatLocalizedTimestamp('not-a-date')).toBeNull();
  });
});
