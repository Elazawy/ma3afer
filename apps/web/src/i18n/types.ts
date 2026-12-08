export interface CatalogGradePreview {
  readonly label: string;
  readonly tracks: string;
  readonly summary: string;
}

export interface CapabilityItem {
  readonly term: string;
  readonly title: string;
  readonly description: string;
}

export interface GlossaryItem {
  readonly id: string;
  readonly term: string;
  readonly title: string;
  readonly definition: string;
}

export interface AppMessages {
  readonly brand: {
    readonly name: string;
    readonly tagline: string;
  };
  readonly metadata: {
    readonly title: string;
    readonly description: string;
    readonly appleWebAppTitle: string;
  };
  readonly manifest: {
    readonly name: string;
    readonly shortName: string;
    readonly description: string;
  };
  readonly nav: {
    readonly homeLabel: string;
    readonly accountLabel: string;
    readonly tracksLabel: string;
    readonly structureLabel: string;
    readonly healthLabel: string;
    readonly statusBadge: string;
  };
  readonly hero: {
    readonly headline: string;
    readonly subheadline: string;
    readonly primaryCta: string;
    readonly secondaryCta: string;
  };
  readonly catalogPreview: {
    readonly sectionTitle: string;
    readonly sectionSubtitle: string;
    readonly grades: readonly CatalogGradePreview[];
  };
  readonly capabilities: {
    readonly sectionTitle: string;
    readonly sectionSubtitle: string;
    readonly items: readonly CapabilityItem[];
  };
  readonly systemHealth: {
    readonly sectionTitle: string;
    readonly apiLabel: string;
    readonly databaseLabel: string;
    readonly timestampLabel: string;
    readonly sourceLabel: string;
    readonly endpointPath: string;
    readonly databaseStates: {
      readonly up: string;
      readonly down: string;
      readonly unknown: string;
    };
    readonly states: {
      readonly loading: {
        readonly badge: string;
        readonly headline: string;
        readonly apiStatus: string;
        readonly databaseStatus: string;
      };
      readonly ok: {
        readonly badge: string;
        readonly headline: string;
        readonly apiStatus: string;
      };
      readonly degraded: {
        readonly badge: string;
        readonly headlineDatabaseDown: string;
        readonly headlineDatabaseUp: string;
        readonly apiStatus: string;
      };
      readonly unreachable: {
        readonly badge: string;
        readonly apiStatus: string;
        readonly reasons: {
          readonly network_error: string;
          readonly invalid_response: string;
          readonly unexpected_status: string;
        };
      };
    };
    readonly timestampUnavailable: string;
  };
  readonly auth: {
    readonly sectionTitle: string;
    readonly signedInTitle: string;
    readonly loadingMessage: string;
    readonly unauthenticatedHeadline: string;
    readonly unauthenticatedDescription: string;
    readonly signInWithGoogleCta: string;
    readonly signOutCta: string;
    readonly signingOutLabel: string;
    readonly retryCta: string;
    readonly roleLabel: string;
    readonly onboardingLabel: string;
    readonly roles: {
      readonly STUDENT: string;
      readonly TEACHER: string;
      readonly ADMIN: string;
    };
    readonly onboardingStates: {
      readonly completed: string;
      readonly pending: string;
    };
    readonly badges: {
      readonly guest: string;
      readonly active: string;
      readonly loading: string;
      readonly error: string;
    };
    readonly errors: {
      readonly googleCancelled: string;
      readonly networkError: string;
      readonly unexpectedError: string;
      readonly signOutFailed: string;
    };
  };
  readonly glossary: {
    readonly sectionTitle: string;
    readonly hint: string;
    readonly activeLabel: string;
    readonly items: readonly GlossaryItem[];
  };
  readonly footer: {
    readonly note: string;
    readonly contractNote: string;
  };
  readonly errors: {
    readonly notFound: {
      readonly code: string;
      readonly badge: string;
      readonly title: string;
      readonly description: string;
      readonly backHomeCta: string;
    };
    readonly globalError: {
      readonly code: string;
      readonly badge: string;
      readonly title: string;
      readonly description: string;
      readonly retryCta: string;
      readonly backHomeCta: string;
    };
  };
}
