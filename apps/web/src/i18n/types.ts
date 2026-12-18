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
    readonly catalogLabel: string;
    readonly tracksLabel: string;
    readonly structureLabel: string;
    readonly menuLabel: string;
  };
  readonly publicCatalog: {
    readonly track: string;
    readonly subject: string;
    readonly results: string;
    readonly placeholder: string;
    readonly search: string;
    readonly empty: string;
    readonly error: string;
  };
  readonly theme: {
    readonly switchToDarkLabel: string;
    readonly switchToLightLabel: string;
    readonly switchToDarkAriaLabel: string;
    readonly switchToLightAriaLabel: string;
  };
  readonly hero: {
    readonly headline: string;
    readonly brandLine: string;
    readonly subheadline: string;
    readonly gradeLabel: string;
  };
  readonly preview: {
    readonly title: string;
    readonly lesson: string;
    readonly steps: readonly {
      readonly explanation: string;
      readonly equation: string;
    }[];
    readonly close: string;
    readonly play: string;
    readonly pause: string;
    readonly replay: string;
  };
  readonly catalogPreview: { readonly grades: readonly CatalogGradePreview[] };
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
    readonly routes: {
      readonly continueOnboardingCta: string;
      readonly goToStudentHomeCta: string;
      readonly goToTeacherApplyCta: string;
      readonly goToTeacherDashboardCta: string;
      readonly goToAdminCta: string;
    };
  };
  readonly workspace: {
    readonly homeLink: string;
    readonly studentHomeLink: string;
    readonly teacherDashboardLink: string;
    readonly adminPortalLink: string;
    readonly devicesLink: string;
    readonly signOutCta: string;
    readonly signingOutLabel: string;
    readonly loadingSession: string;
    readonly sessionError: string;
    readonly retryCta: string;
  };
  readonly onboarding: {
    readonly pageTitle: string;
    readonly pageSubtitle: string;
    readonly rolePromptTitle: string;
    readonly rolePromptSubtitle: string;
    readonly studentPathTitle: string;
    readonly studentPathSummary: string;
    readonly studentPathBadge: string;
    readonly teacherPathTitle: string;
    readonly teacherPathSummary: string;
    readonly teacherPathBadge: string;
    readonly studentForm: {
      readonly title: string;
      readonly subtitle: string;
      readonly fullNameLabel: string;
      readonly fullNamePlaceholder: string;
      readonly phoneLabel: string;
      readonly phonePlaceholder: string;
      readonly phoneHint: string;
      readonly parentPhoneLabel: string;
      readonly parentPhonePlaceholder: string;
      readonly gradeLabel: string;
      readonly gradePlaceholder: string;
      readonly trackLabel: string;
      readonly trackPlaceholder: string;
      readonly selectGradeFirstHint: string;
      readonly noTracksForGradeHint: string;
      readonly invalidTrackSelectionError: string;
      readonly generalSystemGroupLabel: string;
      readonly baccalaureateSystemGroupLabel: string;
      readonly governorateLabel: string;
      readonly governoratePlaceholder: string;
      readonly submitCta: string;
      readonly submittingLabel: string;
    };
    readonly teacherConfirm: {
      readonly title: string;
      readonly description: string;
      readonly requirementsHeading: string;
      readonly requirements: readonly string[];
      readonly confirmCta: string;
      readonly confirmingLabel: string;
      readonly backToChoiceCta: string;
    };
    readonly errors: {
      readonly loadCatalogFailed: string;
      readonly submitFailed: string;
      readonly alreadyCompleted: string;
      readonly networkError: string;
    };
  };
  readonly studentHome: {
    readonly phoneVerification: {
      readonly title: string;
      readonly intro: string;
      readonly sent: string;
      readonly label: string;
      readonly send: string;
      readonly resend: string;
      readonly confirm: string;
      readonly cancel: string;
      readonly invalid: string;
      readonly error: string;
      readonly claimed: string;
      readonly cooldown: string;
    };
    readonly pageTitle: string;
    readonly welcomePrefix: string;
    readonly profileHeading: string;
    readonly devicesHeading: string;
    readonly fullNameLabel: string;
    readonly phoneLabel: string;
    readonly parentPhoneLabel: string;
    readonly phoneUnverifiedBadge: string;
    readonly phoneVerifiedBadge: string;
    readonly gradeLabel: string;
    readonly trackLabel: string;
    readonly systemLabels: {
      readonly GENERAL_SECONDARY: string;
      readonly BACCALAUREATE: string;
    };
    readonly governorateLabel: string;
    readonly devicesCountLabel: string;
    readonly manageDevicesCta: string;
    readonly wallet: {
      readonly heading: string;
      readonly balance: string;
      readonly currency: string;
      readonly activity: string;
      readonly empty: string;
      readonly loading: string;
      readonly loadError: string;
    };
    readonly loadingMessage: string;
    readonly loadError: string;
  };
  readonly teacherApply: {
    readonly pageTitle: string;
    readonly pageSubtitle: string;
    readonly exemptNote: string;
    readonly loadingMessage: string;
    readonly loadError: string;
    readonly backHomeCta: string;
    readonly statuses: {
      readonly DRAFT: string;
      readonly SUBMITTED: string;
      readonly APPROVED: string;
      readonly REJECTED: string;
    };
    readonly checklist: {
      readonly heading: string;
      readonly readyCountLabel: string;
      readonly completeLabel: string;
      readonly pendingLabel: string;
      readonly items: {
        readonly phone: string;
        readonly yearsOfExperience: string;
        readonly sampleVideoUrl: string;
        readonly requestedSelections: string;
        readonly nationalIdDocument: string;
      };
    };
    readonly form: {
      readonly contactHeading: string;
      readonly contactSubtitle: string;
      readonly phoneLabel: string;
      readonly phonePlaceholder: string;
      readonly phoneHint: string;
      readonly yearsOfExperienceLabel: string;
      readonly yearsOfExperiencePlaceholder: string;
      readonly sampleVideoUrlLabel: string;
      readonly sampleVideoUrlPlaceholder: string;
      readonly sampleVideoUrlHint: string;
      readonly selectionsHeading: string;
      readonly selectionsSubtitle: string;
      readonly selectionsEmptyCatalog: string;
      readonly noSubjectsForGrade: string;
      readonly staleSelectionsTitle: string;
      readonly staleSelectionsBody: string;
      readonly removeStaleSelectionCta: string;
      readonly selectedCountLabel: string;
      readonly evidenceHeading: string;
      readonly evidencePrivacyNote: string;
      readonly evidenceAcceptedTypesHint: string;
      readonly maxFileSizeBadgeLabel: string;
      readonly kilobyteUnit: string;
      readonly megabyteUnit: string;
      readonly uploadDocumentLabel: string;
      readonly replaceDocumentLabel: string;
      readonly uploadingLabel: string;
      readonly viewDocumentCta: string;
      readonly deleteDocumentCta: string;
      readonly deletingDocumentLabel: string;
      readonly confirmDeleteDocumentLabel: string;
      readonly confirmDeleteDocumentAction: string;
      readonly cancelDeleteDocumentAction: string;
      readonly fileNameLabel: string;
      readonly fileSizeLabel: string;
      readonly uploadedAtLabel: string;
      readonly saveDraftCta: string;
      readonly savingDraftLabel: string;
      readonly submitCta: string;
      readonly submittingLabel: string;
      readonly rejectionFeedbackTitle: string;
    };
    readonly submittedView: {
      readonly heading: string;
      readonly description: string;
      readonly approvedNotice: string;
      readonly rejectedNotice: string;
      readonly rejectedReasonLabel: string;
      readonly reviewedAtLabel: string;
      readonly returnToDraftCta: string;
      readonly returningToDraftLabel: string;
      readonly submittedAtLabel: string;
      readonly phoneLabel: string;
      readonly yearsOfExperienceLabel: string;
      readonly yearsUnit: string;
      readonly sampleVideoLabel: string;
      readonly openVideoCta: string;
      readonly selectionsLabel: string;
      readonly nationalIdLabel: string;
      readonly viewPrivateDocumentCta: string;
    };
    readonly notices: {
      readonly draftSaved: string;
      readonly documentUploaded: string;
      readonly documentRemoved: string;
      readonly submittedSuccess: string;
      readonly returnedToDraft: string;
    };
    readonly errors: {
      readonly saveFailed: string;
      readonly submitFailed: string;
      readonly returnToDraftFailed: string;
      readonly incompleteBeforeSubmit: string;
      readonly invalidCatalogSelection: string;
      readonly unsupportedFileType: string;
      readonly fileTooLarge: string;
      readonly uploadFailed: string;
      readonly deleteDocumentFailed: string;
      readonly networkError: string;
      readonly notEditable: string;
    };
  };
  readonly teacherDashboard: {
    readonly pageTitle: string;
    readonly pageSubtitle: string;
    readonly badge: string;
    readonly loadingMessage: string;
    readonly loadError: string;
    readonly profileHeading: string;
    readonly displayNameLabel: string;
    readonly emailLabel: string;
    readonly phoneLabel: string;
    readonly phoneVerifiedBadge: string;
    readonly phoneUnverifiedBadge: string;
    readonly yearsOfExperienceLabel: string;
    readonly yearsUnit: string;
    readonly approvedAtLabel: string;
    readonly permissionsHeading: string;
    readonly permissionsSubtitle: string;
    readonly permissionsCountLabel: string;
    readonly permissionGrantedAtLabel: string;
    readonly emptyPermissions: string;
    readonly nextStepsHeading: string;
    readonly nextStepsBody: string;
  };
  readonly teacherCourses: {
    readonly packages: {
      readonly heading: string;
      readonly add: string;
      readonly edit: string;
      readonly name: string;
      readonly price: string;
      readonly minimum: string;
      readonly lectures: string;
      readonly save: string;
      readonly saved: string;
      readonly failed: string;
      readonly invalidName: string;
      readonly invalidLectures: string;
      readonly separator: string;
      readonly noLectures: string;
      readonly hint: string;
    };
    readonly sectionHeading: string;
    readonly sectionSubtitle: string;
    readonly coursesCountLabel: string;
    readonly openCreateFormCta: string;
    readonly closeCreateFormCta: string;
    readonly createFormHeading: string;
    readonly createFormSubtitle: string;
    readonly emptyCourses: string;
    readonly noPermittedOfferingsTitle: string;
    readonly noPermittedOfferingsBody: string;
    readonly academicYearLabel: string;
    readonly offeringLabel: string;
    readonly selectOfferingPlaceholder: string;
    readonly titleLabel: string;
    readonly titlePlaceholder: string;
    readonly descriptionLabel: string;
    readonly descriptionPlaceholder: string;
    readonly descriptionHint: string;
    readonly createSubmitCta: string;
    readonly creatingLabel: string;
    readonly cancelCreateCta: string;
    readonly openForEditCta: string;
    readonly openCreatedCourseCta: string;
    readonly updatedAtLabel: string;
    readonly createdAtLabel: string;
    readonly statuses: {
      readonly DRAFT: string;
      readonly IN_REVIEW: string;
      readonly PUBLISHED: string;
      readonly REJECTED: string;
      readonly UNPUBLISHED: string;
    };
    readonly systemLabels: {
      readonly GENERAL_SECONDARY: string;
      readonly BACCALAUREATE: string;
    };
    readonly clone: {
      readonly heading: string;
      readonly year: string;
      readonly action: string;
      readonly pending: string;
      readonly error: string;
    };
    readonly editor: {
      readonly pageTitle: string;
      readonly pageSubtitle: string;
      readonly backToDashboardCta: string;
      readonly loadingMessage: string;
      readonly loadError: string;
      readonly notFoundTitle: string;
      readonly notFoundBody: string;
      readonly formHeading: string;
      readonly saveChangesCta: string;
      readonly savingChangesLabel: string;
      readonly nonDraftReadOnlyNotice: string;
      readonly revokedOfferingNotice: string;
      readonly revokedOfferingTag: string;
      readonly summaryHeading: string;
      readonly subjectLabel: string;
      readonly gradeLabel: string;
      readonly trackLabel: string;
      readonly systemLabel: string;
      readonly statusLabel: string;
      readonly sectionsCountLabel: string;
      readonly lecturesCountLabel: string;
      readonly minLecturePriceLabel: string;
      readonly nextStepsHeading: string;
      readonly nextStepsBody: string;
    };
    readonly moderation: {
      readonly heading: string;
      readonly progressLabel: string;
      readonly progressDivider: string;
      readonly autoPublishUnlockedBadge: string;
      readonly reviewRequiredHint: string;
      readonly autoPublishHint: string;
      readonly submitForReviewCta: string;
      readonly submittingForReviewLabel: string;
      readonly publishNowCta: string;
      readonly publishingNowLabel: string;
      readonly inReviewNotice: string;
      readonly rejectedNotice: string;
      readonly rejectionReasonLabel: string;
      readonly previousRejectionHeading: string;
      readonly returnToDraftCta: string;
      readonly returningToDraftLabel: string;
      readonly publishedNotice: string;
      readonly viewPublicPageCta: string;
      readonly unpublishCta: string;
      readonly unpublishingLabel: string;
      readonly teacherUnpublishedNotice: string;
      readonly adminUnpublishedNotice: string;
      readonly unpublishReasonLabel: string;
      readonly republishCta: string;
      readonly republishingLabel: string;
      readonly submittedAtLabel: string;
      readonly publishedAtLabel: string;
      readonly reviewedAtLabel: string;
      readonly unpublishedAtLabel: string;
    };
    readonly outline: {
      readonly heading: string;
      readonly subtitle: string;
      readonly sectionsCountLabel: string;
      readonly lecturesCountLabel: string;
      readonly minPriceBadgeLabel: string;
      readonly readOnlyNotice: string;
      readonly publishedAddOnlyNotice: string;
      readonly emptyOutline: string;
      readonly lectureUnpublishedBadge: string;
      readonly lectureUnpublishReasonPrefix: string;
      readonly currencyUnit: string;
      readonly piasterUnit: string;
      readonly addSectionHeading: string;
      readonly sectionTitleLabel: string;
      readonly sectionTitlePlaceholder: string;
      readonly addSectionCta: string;
      readonly addingSectionLabel: string;
      readonly sectionOrderLabel: string;
      readonly sectionLecturesCountLabel: string;
      readonly editSectionCta: string;
      readonly editSectionTitleLabel: string;
      readonly saveSectionCta: string;
      readonly savingSectionLabel: string;
      readonly cancelCta: string;
      readonly moveSectionUpLabel: string;
      readonly moveSectionDownLabel: string;
      readonly emptySectionLectures: string;
      readonly addLectureCta: string;
      readonly closeAddLectureCta: string;
      readonly addLectureHeading: string;
      readonly editLectureCta: string;
      readonly editLectureHeading: string;
      readonly lectureTitleLabel: string;
      readonly lectureTitlePlaceholder: string;
      readonly pricingModeLabel: string;
      readonly paidLectureOption: string;
      readonly freePreviewOption: string;
      readonly freePreviewBadge: string;
      readonly freePreviewHint: string;
      readonly priceEgpLabel: string;
      readonly priceEgpPlaceholder: string;
      readonly priceMinimumHintPrefix: string;
      readonly pricePiastersPreviewLabel: string;
      readonly saveNewLectureCta: string;
      readonly savingLectureLabel: string;
      readonly saveLectureChangesCta: string;
      readonly moveLectureUpLabel: string;
      readonly moveLectureDownLabel: string;
      readonly videos: {
        readonly toggleItemsCta: string;
        readonly closeItemsCta: string;
        readonly itemsCountLabel: string;
        readonly heading: string;
        readonly emptyItems: string;
        readonly addVideoHeading: string;
        readonly titleLabel: string;
        readonly titlePlaceholder: string;
        readonly fileLabel: string;
        readonly acceptedTypesHint: string;
        readonly uploadCta: string;
        readonly uploadingCta: string;
        readonly uploadProgressLabel: string;
        readonly processingProgressLabel: string;
        readonly drmWaitingHint: string;
        readonly drmReadyBadge: string;
        readonly durationLabel: string;
        readonly fileNameLabel: string;
        readonly previewCta: string;
        readonly openingPreviewLabel: string;
        readonly closePreviewCta: string;
        readonly previewHeading: string;
        readonly previewDrmNotice: string;
        readonly refreshStatusCta: string;
        readonly refreshingStatusLabel: string;
        readonly retryUploadCta: string;
        readonly retryingUploadLabel: string;
        readonly moveItemUpLabel: string;
        readonly moveItemDownLabel: string;
        readonly statuses: {
          readonly UPLOADING: string;
          readonly PROCESSING: string;
          readonly READY: string;
          readonly FAILED: string;
        };
        readonly notices: {
          readonly uploadedToProcessing: string;
          readonly statusSynced: string;
          readonly itemsReordered: string;
        };
        readonly errors: {
          readonly titleRequired: string;
          readonly fileRequired: string;
          readonly emptyFile: string;
          readonly unsupportedMimeType: string;
          readonly fileTooLarge: string;
          readonly directUploadFailed: string;
          readonly uploadAborted: string;
          readonly videoNotReady: string;
          readonly retryNotAllowed: string;
          readonly providerUnavailable: string;
          readonly notEditable: string;
          readonly notFound: string;
          readonly actionFailed: string;
          readonly networkError: string;
        };
      };
      readonly attachments: {
        readonly typeBadge: string;
        readonly addAttachmentHeading: string;
        readonly titleLabel: string;
        readonly titlePlaceholder: string;
        readonly fileLabel: string;
        readonly acceptedTypesHint: string;
        readonly uploadCta: string;
        readonly uploadingCta: string;
        readonly uploadProgressLabel: string;
        readonly fileNameLabel: string;
        readonly fileSizeLabel: string;
        readonly kilobyteUnit: string;
        readonly megabyteUnit: string;
        readonly openCta: string;
        readonly openingLabel: string;
        readonly closeAccessLinkCta: string;
        readonly signedAccessNotice: string;
        readonly openSignedLinkFallbackCta: string;
        readonly retryUploadCta: string;
        readonly retryingUploadLabel: string;
        readonly statuses: {
          readonly UPLOADING: string;
          readonly READY: string;
          readonly FAILED: string;
        };
        readonly notices: {
          readonly uploadedReady: string;
        };
        readonly errors: {
          readonly titleRequired: string;
          readonly fileRequired: string;
          readonly emptyFile: string;
          readonly unsupportedMimeType: string;
          readonly fileTooLarge: string;
          readonly directUploadFailed: string;
          readonly uploadAborted: string;
          readonly attachmentNotReady: string;
          readonly uploadIncomplete: string;
          readonly fileReadFailed: string;
          readonly invalidUploadedFile: string;
          readonly retryNotAllowed: string;
          readonly storageUnavailable: string;
          readonly notEditable: string;
          readonly notFound: string;
          readonly actionFailed: string;
          readonly networkError: string;
        };
      };
      readonly quizzes: {
        readonly typeBadge: string;
        readonly addQuizCta: string;
        readonly closeAddQuizCta: string;
        readonly addQuizHeading: string;
        readonly editQuizCta: string;
        readonly closeEditQuizCta: string;
        readonly editQuizHeading: string;
        readonly loadingQuizLabel: string;
        readonly saveQuizCta: string;
        readonly saveQuizChangesCta: string;
        readonly savingQuizLabel: string;
        readonly cancelCta: string;
        readonly previewCta: string;
        readonly closePreviewCta: string;
        readonly previewHeading: string;
        readonly previewRtlBadge: string;
        readonly showAnswerKeysCta: string;
        readonly hideAnswerKeysCta: string;
        readonly correctAnswerBadge: string;
        readonly titleLabel: string;
        readonly titlePlaceholder: string;
        readonly settingsHeading: string;
        readonly passingScoreLabel: string;
        readonly passingScoreHint: string;
        readonly timeLimitLabel: string;
        readonly timeLimitPlaceholder: string;
        readonly timeLimitHint: string;
        readonly noTimeLimitLabel: string;
        readonly minutesUnit: string;
        readonly shuffleQuestionsLabel: string;
        readonly shuffleOptionsLabel: string;
        readonly shuffleQuestionsBadge: string;
        readonly shuffleOptionsBadge: string;
        readonly enabledLabel: string;
        readonly disabledLabel: string;
        readonly questionsHeading: string;
        readonly singleQuestionUnit: string;
        readonly pluralQuestionsUnit: string;
        readonly questionNumberPrefix: string;
        readonly questionTypeLabel: string;
        readonly questionTypes: {
          readonly MCQ: string;
          readonly TRUE_FALSE: string;
        };
        readonly promptLabel: string;
        readonly promptPlaceholder: string;
        readonly optionsHeading: string;
        readonly optionTextLabel: string;
        readonly optionPlaceholder: string;
        readonly optionLetters: readonly [
          string,
          string,
          string,
          string,
          string,
          string,
        ];
        readonly trueOptionLabel: string;
        readonly falseOptionLabel: string;
        readonly selectCorrectOptionLabel: string;
        readonly addOptionCta: string;
        readonly removeOptionCta: string;
        readonly addMcqQuestionCta: string;
        readonly addTrueFalseQuestionCta: string;
        readonly removeQuestionCta: string;
        readonly moveQuestionUpLabel: string;
        readonly moveQuestionDownLabel: string;
        readonly questionImageLabel: string;
        readonly optionImageLabel: string;
        readonly removeImageCta: string;
        readonly uploadingImageLabel: string;
        readonly imageAcceptedTypesHint: string;
        readonly questionImageAltPrefix: string;
        readonly optionImageAltPrefix: string;
        readonly imageAttachedBadge: string;
        readonly latexHint: string;
        readonly liveMathPreviewLabel: string;
        readonly notices: {
          readonly createdSuccess: string;
          readonly updatedSuccess: string;
        };
        readonly errors: {
          readonly titleRequired: string;
          readonly invalidPassingScore: string;
          readonly invalidTimeLimit: string;
          readonly questionsRequired: string;
          readonly promptRequired: string;
          readonly optionTextRequired: string;
          readonly mcqOptionsCount: string;
          readonly trueFalseOptionsCount: string;
          readonly answerKeyRequired: string;
          readonly emptyImageFile: string;
          readonly unsupportedImageMimeType: string;
          readonly imageFileTooLarge: string;
          readonly imageFileReadFailed: string;
          readonly imageDirectUploadFailed: string;
          readonly imageUploadAborted: string;
          readonly imageUploadIncomplete: string;
          readonly imageInvalidUploadedFile: string;
          readonly imageStorageUnavailable: string;
          readonly imageNotReady: string;
          readonly imageUploadInProgress: string;
          readonly notEditable: string;
          readonly notFound: string;
          readonly actionFailed: string;
          readonly networkError: string;
        };
      };
      readonly notices: {
        readonly sectionAdded: string;
        readonly sectionUpdated: string;
        readonly sectionsReordered: string;
        readonly lectureAdded: string;
        readonly lectureUpdated: string;
        readonly lecturesReordered: string;
      };
      readonly errors: {
        readonly invalidSectionTitle: string;
        readonly invalidLectureTitle: string;
        readonly priceRequired: string;
        readonly invalidPriceFormat: string;
        readonly priceMustBePositive: string;
        readonly priceSubPiaster: string;
        readonly priceOverflow: string;
        readonly priceBelowMinimumPrefix: string;
        readonly freePreviewNoPrice: string;
        readonly actionFailed: string;
        readonly notEditable: string;
        readonly notFound: string;
        readonly networkError: string;
      };
    };
    readonly notices: {
      readonly createdSuccess: string;
      readonly updatedSuccess: string;
      readonly submittedForReviewSuccess: string;
      readonly autoPublishedSuccess: string;
      readonly returnedToDraftSuccess: string;
      readonly unpublishedSuccess: string;
      readonly republishedSuccess: string;
    };
    readonly errors: {
      readonly loadError: string;
      readonly createFailed: string;
      readonly updateFailed: string;
      readonly offeringRequired: string;
      readonly invalidAcademicYear: string;
      readonly invalidTitle: string;
      readonly invalidDescription: string;
      readonly emptyUpdate: string;
      readonly notFound: string;
      readonly permissionRequired: string;
      readonly invalidOffering: string;
      readonly notEditable: string;
      readonly invalidTransition: string;
      readonly republishForbidden: string;
      readonly moderationFailed: string;
      readonly networkError: string;
    };
  };
  readonly teacherProfile: {
    readonly heading: string;
    readonly view: string;
    readonly bio: string;
    readonly introVideoUrl: string;
    readonly hint: string;
    readonly save: string;
    readonly saving: string;
    readonly saved: string;
    readonly failed: string;
    readonly invalidUrl: string;
    readonly watch: string;
    readonly courses: string;
    readonly empty: string;
    readonly error: string;
    readonly retry: string;
  };
  readonly publicCourse: {
    readonly packagesHeading: string;
    readonly metadataFallbackTitle: string;
    readonly metadataFallbackDescription: string;
    readonly homeLink: string;
    readonly teacherLabel: string;
    readonly unnamedTeacher: string;
    readonly academicYearLabel: string;
    readonly systemLabels: {
      readonly GENERAL_SECONDARY: string;
      readonly BACCALAUREATE: string;
    };
    readonly sectionsCountLabel: string;
    readonly lecturesCountLabel: string;
    readonly freePreviewsCountLabel: string;
    readonly outlineHeading: string;
    readonly outlineSubtitle: string;
    readonly emptyOutline: string;
    readonly sectionOrderLabel: string;
    readonly emptySectionLectures: string;
    readonly freePreviewBadge: string;
    readonly currencyUnit: string;
    readonly lectureItemsCountLabel: string;
    readonly itemTypes: {
      readonly VIDEO: string;
      readonly ATTACHMENT: string;
      readonly QUIZ: string;
    };
    readonly videoDurationMinutesUnit: string;
    readonly quizQuestionsUnit: string;
    readonly itemReadyLabel: string;
    readonly itemPreparingLabel: string;
    readonly preview: {
      readonly play: string;
      readonly loading: string;
      readonly close: string;
      readonly unavailable: string;
      readonly error: string;
    };
    readonly errorBadge: string;
    readonly errorTitle: string;
    readonly errorDescription: string;
    readonly backHomeCta: string;
  };
  readonly adminShell: {
    readonly pageTitle: string;
    readonly badge: string;
    readonly headline: string;
    readonly description: string;
    readonly devicesCta: string;
    readonly backHomeCta: string;
    readonly tabs: {
      readonly catalog: string;
      readonly teacherApplications: string;
      readonly teachingPermissions: string;
      readonly rechargeCodes: string;
      readonly courses: string;
    };
  };
  readonly rechargeCodes: {
    readonly newBatch: string;
    readonly invalidValue: string;
    readonly loading: string;
    readonly value: string;
    readonly quantity: string;
    readonly expires: string;
    readonly teacher: string;
    readonly untagged: string;
    readonly issue: string;
    readonly invalid: string;
    readonly error: string;
    readonly teacherError: string;
    readonly csv: string;
    readonly pdf: string;
    readonly help: string;
    readonly batches: string;
    readonly choose: string;
    readonly empty: string;
    readonly refresh: string;
    readonly currency: string;
    readonly count: string;
    readonly revoke: string;
    readonly confirm: string;
    readonly cancel: string;
    readonly warning: string;
    readonly statuses: Record<
      'ACTIVE' | 'REDEEMED' | 'EXPIRED' | 'REVOKED',
      string
    >;
  };
  readonly adminCourses: {
    readonly sectionTitle: string;
    readonly sectionSubtitle: string;
    readonly loadingMessage: string;
    readonly loadError: string;
    readonly detailLoadError: string;
    readonly emptyQueueMessage: string;
    readonly selectPromptMessage: string;
    readonly tabs: {
      readonly IN_REVIEW: string;
      readonly PUBLISHED: string;
      readonly REJECTED: string;
      readonly UNPUBLISHED: string;
    };
    readonly statuses: {
      readonly IN_REVIEW: string;
      readonly PUBLISHED: string;
      readonly REJECTED: string;
      readonly UNPUBLISHED: string;
    };
    readonly queue: {
      readonly unnamedTeacher: string;
      readonly approvedCoursesLabel: string;
      readonly sectionsLabel: string;
      readonly lecturesLabel: string;
      readonly unpublishedLecturesLabel: string;
      readonly submittedAtLabel: string;
      readonly openDetailCta: string;
    };
    readonly detail: {
      readonly courseHeading: string;
      readonly teacherLabel: string;
      readonly emailLabel: string;
      readonly approvedCountLabel: string;
      readonly offeringLabel: string;
      readonly academicYearLabel: string;
      readonly systemLabel: string;
      readonly descriptionLabel: string;
      readonly noDescriptionLabel: string;
      readonly submittedAtLabel: string;
      readonly reviewedAtLabel: string;
      readonly reviewedByLabel: string;
      readonly adminApprovedAtLabel: string;
      readonly publishedAtLabel: string;
      readonly unpublishedAtLabel: string;
      readonly unpublishedByLabel: string;
      readonly unpublishReasonLabel: string;
      readonly rejectionReasonLabel: string;
      readonly openPublicPageCta: string;
      readonly outlineHeading: string;
      readonly emptyOutline: string;
      readonly emptySectionLectures: string;
      readonly freePreviewBadge: string;
      readonly currencyUnit: string;
      readonly lecturePublishedBadge: string;
      readonly lectureUnpublishedBadge: string;
      readonly lectureItemsCountLabel: string;
      readonly unpublishReasonPlaceholder: string;
      readonly unpublishLectureCta: string;
      readonly unpublishingLectureLabel: string;
      readonly republishLectureCta: string;
      readonly republishingLectureLabel: string;
    };
    readonly actions: {
      readonly decisionHeading: string;
      readonly approveCta: string;
      readonly approvingLabel: string;
      readonly rejectHeading: string;
      readonly rejectionReasonLabel: string;
      readonly rejectionReasonPlaceholder: string;
      readonly rejectCta: string;
      readonly rejectingLabel: string;
      readonly unpublishHeading: string;
      readonly unpublishReasonLabel: string;
      readonly unpublishReasonPlaceholder: string;
      readonly unpublishCta: string;
      readonly unpublishingLabel: string;
      readonly republishCta: string;
      readonly republishingLabel: string;
    };
    readonly notices: {
      readonly approvedSuccess: string;
      readonly rejectedSuccess: string;
      readonly unpublishedSuccess: string;
      readonly republishedSuccess: string;
      readonly lectureUnpublishedSuccess: string;
      readonly lectureRepublishedSuccess: string;
    };
    readonly errors: {
      readonly rejectionReasonRequired: string;
      readonly actionFailed: string;
      readonly networkError: string;
    };
  };
  readonly adminTeacherApplications: {
    readonly sectionTitle: string;
    readonly sectionSubtitle: string;
    readonly loadingMessage: string;
    readonly loadError: string;
    readonly detailLoadError: string;
    readonly emptyQueueMessage: string;
    readonly selectPromptMessage: string;
    readonly tabs: {
      readonly SUBMITTED: string;
      readonly APPROVED: string;
      readonly REJECTED: string;
    };
    readonly statuses: {
      readonly DRAFT: string;
      readonly SUBMITTED: string;
      readonly APPROVED: string;
      readonly REJECTED: string;
    };
    readonly queue: {
      readonly unnamedApplicant: string;
      readonly requestedCountLabel: string;
      readonly grantedCountLabel: string;
      readonly submittedAtLabel: string;
      readonly reviewedAtLabel: string;
      readonly openDetailCta: string;
      readonly phoneVerifiedBadge: string;
    };
    readonly detail: {
      readonly applicantHeading: string;
      readonly emailLabel: string;
      readonly phoneLabel: string;
      readonly yearsOfExperienceLabel: string;
      readonly yearsUnit: string;
      readonly submittedAtLabel: string;
      readonly reviewedAtLabel: string;
      readonly reviewedByLabel: string;
      readonly sampleVideoLabel: string;
      readonly openVideoCta: string;
      readonly evidenceHeading: string;
      readonly evidencePrivacyNote: string;
      readonly openEvidenceCta: string;
      readonly noEvidenceLabel: string;
      readonly requestedSelectionsHeading: string;
      readonly staleSelectionBadge: string;
      readonly grantedPermissionsHeading: string;
      readonly noGrantedPermissions: string;
      readonly managePermissionsCta: string;
      readonly rejectionReasonLabel: string;
    };
    readonly reviewForm: {
      readonly decisionHeading: string;
      readonly phoneVerifyLabel: string;
      readonly phoneVerifyHint: string;
      readonly permissionsSelectHeading: string;
      readonly permissionsSelectHint: string;
      readonly selectedPermissionsCountLabel: string;
      readonly approveCta: string;
      readonly approvingLabel: string;
      readonly rejectHeading: string;
      readonly rejectionReasonLabel: string;
      readonly rejectionReasonPlaceholder: string;
      readonly rejectCta: string;
      readonly rejectingLabel: string;
    };
    readonly notices: {
      readonly approvedSuccess: string;
      readonly rejectedSuccess: string;
    };
    readonly errors: {
      readonly phoneCheckRequired: string;
      readonly permissionRequired: string;
      readonly rejectionReasonRequired: string;
      readonly actionFailed: string;
      readonly networkError: string;
    };
  };
  readonly adminTeachingPermissions: {
    readonly sectionTitle: string;
    readonly sectionSubtitle: string;
    readonly loadingMessage: string;
    readonly loadError: string;
    readonly detailLoadError: string;
    readonly catalogLoadError: string;
    readonly emptyTeachersMessage: string;
    readonly selectTeacherPrompt: string;
    readonly teacherList: {
      readonly unnamedTeacher: string;
      readonly permissionsCountLabel: string;
      readonly approvedAtLabel: string;
      readonly manageCta: string;
    };
    readonly detail: {
      readonly teacherHeading: string;
      readonly emailLabel: string;
      readonly phoneLabel: string;
      readonly approvedAtLabel: string;
      readonly activePermissionsHeading: string;
      readonly activePermissionsCountLabel: string;
      readonly emptyPermissions: string;
      readonly grantedAtLabel: string;
    };
    readonly grantForm: {
      readonly heading: string;
      readonly hint: string;
      readonly gradeLabel: string;
      readonly selectGradePlaceholder: string;
      readonly subjectLabel: string;
      readonly selectSubjectPlaceholder: string;
      readonly noSubjectsForGradeHint: string;
      readonly emptyCatalogHint: string;
      readonly alreadyGrantedTag: string;
      readonly submitCta: string;
      readonly submittingLabel: string;
    };
    readonly revoke: {
      readonly revokeCta: string;
      readonly confirmRevokeLabel: string;
      readonly confirmRevokeAction: string;
      readonly cancelCta: string;
      readonly revokingLabel: string;
    };
    readonly notices: {
      readonly grantedSuccess: string;
      readonly revokedSuccess: string;
    };
    readonly errors: {
      readonly selectionRequired: string;
      readonly alreadyGranted: string;
      readonly actionFailed: string;
      readonly networkError: string;
    };
  };
  readonly adminCatalog: {
    readonly sectionTitle: string;
    readonly sectionSubtitle: string;
    readonly tabs: {
      readonly gradesTracks: string;
      readonly subjectsOfferings: string;
    };
    readonly common: {
      readonly loadingMessage: string;
      readonly loadError: string;
      readonly saveCta: string;
      readonly savingLabel: string;
      readonly cancelCta: string;
      readonly editCta: string;
      readonly deleteCta: string;
      readonly deletingLabel: string;
      readonly createCta: string;
      readonly creatingLabel: string;
      readonly slugLabel: string;
      readonly slugPlaceholder: string;
      readonly slugHint: string;
      readonly sortOrderLabel: string;
      readonly nameArLabel: string;
      readonly systemLabel: string;
      readonly systemLabels: {
        readonly GENERAL_SECONDARY: string;
        readonly BACCALAUREATE: string;
      };
      readonly studentCountLabel: string;
      readonly offeringCountLabel: string;
      readonly gradeCountLabel: string;
      readonly actionFailedError: string;
      readonly networkError: string;
      readonly confirmDeleteLabel: string;
      readonly confirmDeleteAction: string;
    };
    readonly grades: {
      readonly heading: string;
      readonly createTitle: string;
      readonly namePlaceholder: string;
      readonly emptyMessage: string;
      readonly pairedTracksLabel: string;
      readonly noPairedTracks: string;
      readonly associateTrackLabel: string;
      readonly selectTrackPlaceholder: string;
      readonly associateCta: string;
      readonly associatingLabel: string;
      readonly disassociateCta: string;
      readonly allTracksPairedHint: string;
      readonly createdNotice: string;
      readonly updatedNotice: string;
      readonly deletedNotice: string;
      readonly pairedNotice: string;
      readonly disassociatedNotice: string;
    };
    readonly tracks: {
      readonly heading: string;
      readonly createTitle: string;
      readonly namePlaceholder: string;
      readonly emptyMessage: string;
      readonly createdNotice: string;
      readonly updatedNotice: string;
      readonly deletedNotice: string;
    };
    readonly subjects: {
      readonly heading: string;
      readonly createTitle: string;
      readonly namePlaceholder: string;
      readonly emptyMessage: string;
      readonly createdNotice: string;
      readonly updatedNotice: string;
      readonly deletedNotice: string;
    };
    readonly offerings: {
      readonly heading: string;
      readonly createTitle: string;
      readonly subjectLabel: string;
      readonly selectSubjectPlaceholder: string;
      readonly gradeLabel: string;
      readonly selectGradePlaceholder: string;
      readonly trackLabel: string;
      readonly selectTrackPlaceholder: string;
      readonly filterGradeLabel: string;
      readonly filterTrackLabel: string;
      readonly allGradesOption: string;
      readonly allTracksOption: string;
      readonly noTracksForGradeHint: string;
      readonly invalidGradeTrackError: string;
      readonly emptyMessage: string;
      readonly createdNotice: string;
      readonly updatedNotice: string;
      readonly deletedNotice: string;
    };
  };
  readonly devicesSettings: {
    readonly pageTitle: string;
    readonly pageSubtitle: string;
    readonly slotUsageLabel: string;
    readonly exemptBanner: string;
    readonly loadingMessage: string;
    readonly emptyMessage: string;
    readonly currentDeviceBadge: string;
    readonly lastActiveLabel: string;
    readonly createdAtLabel: string;
    readonly removeButton: string;
    readonly confirmRemoveTitle: string;
    readonly confirmRemoveAction: string;
    readonly cancelRemoveAction: string;
    readonly removingLabel: string;
    readonly cooldownActiveTitle: string;
    readonly cooldownActiveBody: string;
    readonly nextAvailableLabel: string;
    readonly removedSuccessMessage: string;
    readonly loadError: string;
    readonly removeError: string;
  };
  readonly deviceBlocked: {
    readonly pageTitle: string;
    readonly badge: string;
    readonly headline: string;
    readonly description: string;
    readonly activeDevicesHeading: string;
    readonly lastActiveLabel: string;
    readonly removeDeviceCta: string;
    readonly confirmRemoveAction: string;
    readonly cancelRemoveAction: string;
    readonly removingLabel: string;
    readonly cooldownTitle: string;
    readonly cooldownSupportBody: string;
    readonly nextAvailableLabel: string;
    readonly slotFreedTitle: string;
    readonly slotFreedDescription: string;
    readonly signInNowCta: string;
    readonly expiredTitle: string;
    readonly expiredDescription: string;
    readonly restartSignInCta: string;
    readonly loadingMessage: string;
    readonly loadError: string;
  };
  readonly glossary: {
    readonly sectionTitle: string;
    readonly hint: string;
    readonly activeLabel: string;
    readonly items: readonly GlossaryItem[];
  };
  readonly footer: {
    readonly note: string;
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
