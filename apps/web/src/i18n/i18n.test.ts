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
        routes: {
          continueOnboardingCta: 'Complete onboarding',
          goToStudentHomeCta: 'Open student home',
          goToTeacherApplyCta: 'Open teacher application',
          goToAdminCta: 'Open admin shell',
        },
      },
      workspace: {
        homeLink: 'Home',
        studentHomeLink: 'Student home',
        devicesLink: 'Registered devices',
        signOutCta: 'Sign out',
        signingOutLabel: 'Signing out...',
        loadingSession: 'Checking session...',
        sessionError: 'Could not verify session.',
        retryCta: 'Retry',
      },
      onboarding: {
        pageTitle: 'Onboarding',
        pageSubtitle: 'Choose your path',
        rolePromptTitle: 'Role',
        rolePromptSubtitle: 'Pick student or teacher',
        studentPathTitle: 'Student',
        studentPathSummary: 'Complete profile',
        studentPathBadge: 'Student',
        teacherPathTitle: 'Teacher',
        teacherPathSummary: 'Apply to teach',
        teacherPathBadge: 'Teacher',
        studentForm: {
          title: 'Student profile',
          subtitle: 'Required fields',
          fullNameLabel: 'Full Arabic name',
          fullNamePlaceholder: 'Name',
          phoneLabel: 'Phone',
          phonePlaceholder: '01012345678',
          phoneHint: 'Unverified',
          parentPhoneLabel: 'Parent phone',
          parentPhonePlaceholder: '01198765432',
          gradeLabel: 'Grade',
          gradePlaceholder: 'Select grade',
          trackLabel: 'Track',
          trackPlaceholder: 'Select track',
          selectGradeFirstHint: 'Select grade first',
          noTracksForGradeHint: 'No tracks available for this grade yet',
          invalidTrackSelectionError:
            'Select an available track for this grade',
          generalSystemGroupLabel: 'General Secondary',
          baccalaureateSystemGroupLabel: 'Baccalaureate',
          governorateLabel: 'Governorate',
          governoratePlaceholder: 'Select governorate',
          submitCta: 'Submit',
          submittingLabel: 'Submitting...',
        },
        teacherConfirm: {
          title: 'Teacher application',
          description: 'Confirm teacher role',
          requirementsHeading: 'Requirements',
          requirements: ['National ID'],
          confirmCta: 'Continue',
          confirmingLabel: 'Continuing...',
          backToChoiceCta: 'Back',
        },
        errors: {
          loadCatalogFailed: 'Failed to load catalog',
          submitFailed: 'Submit failed',
          alreadyCompleted: 'Already completed',
          networkError: 'Network error',
        },
      },
      studentHome: {
        pageTitle: 'Student Home',
        welcomePrefix: 'Welcome',
        profileHeading: 'Profile',
        devicesHeading: 'Devices',
        fullNameLabel: 'Full name',
        phoneLabel: 'Phone',
        parentPhoneLabel: 'Parent phone',
        phoneUnverifiedBadge: 'Unverified',
        phoneVerifiedBadge: 'Verified',
        gradeLabel: 'Grade',
        trackLabel: 'Track',
        systemLabels: {
          GENERAL_SECONDARY: 'General Secondary',
          BACCALAUREATE: 'Baccalaureate',
        },
        governorateLabel: 'Governorate',
        devicesCountLabel: 'Active devices',
        manageDevicesCta: 'Manage devices',
        m0NoticeTitle: 'Ready',
        m0NoticeBody: 'Profile saved.',
        loadingMessage: 'Loading...',
        loadError: 'Failed to load',
      },
      teacherApply: {
        pageTitle: 'Teacher Application',
        badge: 'M1',
        headline: 'Teacher intent recorded',
        description: 'Full form lands in M1.',
        exemptNote: 'Exempt from device limit.',
        checklistHeading: 'Checklist',
        checklistItems: ['National ID'],
        backHomeCta: 'Back home',
      },
      adminShell: {
        pageTitle: 'Admin',
        badge: 'Admin',
        headline: 'Admin active',
        description: 'Manage the catalog below.',
        devicesCta: 'Devices',
        backHomeCta: 'Back home',
      },
      adminCatalog: {
        sectionTitle: 'Academic Catalog',
        sectionSubtitle: 'Manage grades, tracks, subjects, and offerings.',
        tabs: {
          gradesTracks: 'Grades & Tracks',
          subjectsOfferings: 'Subjects & Offerings',
        },
        common: {
          loadingMessage: 'Loading catalog...',
          loadError: 'Failed to load catalog',
          saveCta: 'Save',
          savingLabel: 'Saving...',
          cancelCta: 'Cancel',
          editCta: 'Edit',
          deleteCta: 'Delete',
          deletingLabel: 'Deleting...',
          createCta: 'Add',
          creatingLabel: 'Adding...',
          slugLabel: 'Slug',
          slugPlaceholder: 'secondary-1',
          slugHint: 'Auto-generated if empty',
          sortOrderLabel: 'Order',
          nameArLabel: 'Arabic Name',
          systemLabel: 'System',
          systemLabels: {
            GENERAL_SECONDARY: 'General Secondary',
            BACCALAUREATE: 'Baccalaureate',
          },
          studentCountLabel: 'students',
          offeringCountLabel: 'offerings',
          gradeCountLabel: 'grades',
          actionFailedError: 'Action failed',
          networkError: 'Network error',
          confirmDeleteLabel: 'Confirm delete?',
          confirmDeleteAction: 'Confirm',
        },
        grades: {
          heading: 'Grades',
          createTitle: 'New Grade',
          namePlaceholder: 'Grade name',
          emptyMessage: 'No grades',
          pairedTracksLabel: 'Paired Tracks',
          noPairedTracks: 'No paired tracks',
          associateTrackLabel: 'Pair Track',
          selectTrackPlaceholder: 'Select track',
          associateCta: 'Associate',
          associatingLabel: 'Associating...',
          disassociateCta: 'Disassociate',
          allTracksPairedHint: 'All tracks paired',
          createdNotice: 'Grade created',
          updatedNotice: 'Grade updated',
          deletedNotice: 'Grade deleted',
          pairedNotice: 'Track paired',
          disassociatedNotice: 'Track disassociated',
        },
        tracks: {
          heading: 'Tracks',
          createTitle: 'New Track',
          namePlaceholder: 'Track name',
          emptyMessage: 'No tracks',
          createdNotice: 'Track created',
          updatedNotice: 'Track updated',
          deletedNotice: 'Track deleted',
        },
        subjects: {
          heading: 'Subjects',
          createTitle: 'New Subject',
          namePlaceholder: 'Subject name',
          emptyMessage: 'No subjects',
          createdNotice: 'Subject created',
          updatedNotice: 'Subject updated',
          deletedNotice: 'Subject deleted',
        },
        offerings: {
          heading: 'Subject Offerings',
          createTitle: 'New Offering',
          subjectLabel: 'Subject',
          selectSubjectPlaceholder: 'Select subject',
          gradeLabel: 'Grade',
          selectGradePlaceholder: 'Select grade',
          trackLabel: 'Track',
          selectTrackPlaceholder: 'Select track',
          filterGradeLabel: 'Filter grade',
          filterTrackLabel: 'Filter track',
          allGradesOption: 'All grades',
          allTracksOption: 'All tracks',
          noTracksForGradeHint: 'No tracks for grade',
          invalidGradeTrackError: 'Select valid grade and track',
          emptyMessage: 'No offerings',
          createdNotice: 'Offering created',
          updatedNotice: 'Offering updated',
          deletedNotice: 'Offering deleted',
        },
      },
      devicesSettings: {
        pageTitle: 'Registered Devices',
        pageSubtitle: 'Max 2 devices',
        slotUsageLabel: 'Active devices',
        exemptBanner: 'Exempt',
        loadingMessage: 'Loading...',
        emptyMessage: 'None',
        currentDeviceBadge: 'Current device',
        lastActiveLabel: 'Last active',
        createdAtLabel: 'Created',
        removeButton: 'Remove',
        confirmRemoveTitle: 'Confirm?',
        confirmRemoveAction: 'Confirm',
        cancelRemoveAction: 'Cancel',
        removingLabel: 'Removing...',
        cooldownActiveTitle: 'Cooldown active',
        cooldownActiveBody: 'Contact support for Admin reset.',
        nextAvailableLabel: 'Next available',
        removedSuccessMessage: 'Removed',
        loadError: 'Load error',
        removeError: 'Remove error',
      },
      deviceBlocked: {
        pageTitle: 'Device limit reached',
        badge: '2 / 2',
        headline: 'Blocked',
        description: 'Max 2 devices.',
        activeDevicesHeading: 'Active devices',
        lastActiveLabel: 'Last active',
        removeDeviceCta: 'Remove',
        confirmRemoveAction: 'Confirm',
        cancelRemoveAction: 'Cancel',
        removingLabel: 'Removing...',
        cooldownTitle: 'Cooldown active',
        cooldownSupportBody: 'Contact support for Admin reset.',
        nextAvailableLabel: 'Next available',
        slotFreedTitle: 'Slot freed',
        slotFreedDescription: 'Sign in now.',
        signInNowCta: 'Sign in with Google',
        expiredTitle: 'Expired',
        expiredDescription: 'Restart sign-in.',
        restartSignInCta: 'Sign in with Google',
        loadingMessage: 'Loading...',
        loadError: 'Load error',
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
