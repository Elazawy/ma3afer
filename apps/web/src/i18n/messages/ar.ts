import type { AppMessages } from '../types';

export const arMessages: AppMessages = {
  brand: {
    name: 'معافر',
    tagline: 'منصة الثانوية العامة المصرية',
  },
  metadata: {
    title: 'معافر — منصة التعليم للثانوية العامة',
    description:
      'منصة عربية للتعليم الإلكتروني للثانوية العامة المصرية: محاضرات وباقات منظمة حسب الصف والشعبة، معاينات مجانية، ومحفظة إلكترونية بالجنيه المصري.',
    appleWebAppTitle: 'معافر',
  },
  manifest: {
    name: 'معافر — منصة الثانوية العامة',
    shortName: 'معافر',
    description:
      'تطبيق ويب عربي للثانوية العامة المصرية يربط الطالب بأفضل المعلمين عبر المحاضرات والباقات والاختبارات التفاعلية.',
  },
  nav: {
    homeLabel: 'الرئيسية',
    accountLabel: 'تسجيل الدخول',
    tracksLabel: 'الصفوف والشعب',
    structureLabel: 'آلية الدراسة',
    menuLabel: 'القائمة',
  },
  theme: {
    switchToDarkLabel: 'الوضع الليلي',
    switchToLightLabel: 'الوضع النهاري',
    switchToDarkAriaLabel: 'التبديل إلى وضع المذاكرة الليلي',
    switchToLightAriaLabel: 'التبديل إلى الوضع النهاري',
  },
  hero: {
    headline: 'ابدأ مذاكرتك',
    brandLine: 'مع معافر',
    subheadline: 'محاضرات وباقات الثانوية العامة حسب صفك وشعبتك',
    gradeLabel: 'اختر صفك الدراسي',
  },
  preview: {
    title: 'معاينة مجانية',
    lesson: 'مثال في الجبر · حل معادلة من الدرجة الأولى',
    steps: [
      {
        explanation: 'ما قيمة س التي تجعل طرفي المعادلة متساويين؟',
        equation: '٢س + ٤ = ١٢',
      },
      {
        explanation: 'نطرح ٤ من الطرفين حتى يتبقى الحد الذي يحتوي على س.',
        equation: '٢س = ١٢ − ٤',
      },
      {
        explanation: 'نقسم الطرفين على ٢ لنحصل على قيمة س.',
        equation: 'س = ٨ ÷ ٢ = ٤',
      },
      {
        explanation: 'نعوّض عن س بالعدد ٤ ونتأكد من تساوي الطرفين.',
        equation: '٢ × ٤ + ٤ = ١٢',
      },
    ],
    close: 'إغلاق',
    play: 'متابعة',
    pause: 'إيقاف مؤقت',
    replay: 'إعادة العرض',
  },
  catalogPreview: {
    grades: [
      {
        label: 'الصف الأول الثانوي',
        tracks: 'عام · البكالوريا المصرية (تمهيدي)',
        summary: 'تأسيس المواد الأساسية مع معاينة مجانية قبل الشراء.',
      },
      {
        label: 'الصف الثاني الثانوي',
        tracks: 'علمي · أدبي · 4 مسارات بكالوريا',
        summary:
          'شعبتا الثانوية العامة ومسارات البكالوريا الأربعة في وحدات متتابعة.',
      },
      {
        label: 'الصف الثالث الثانوي',
        tracks: 'علمي علوم · علمي رياضة · أدبي · 4 مسارات بكالوريا',
        summary:
          'محاضرات فردية أو باقات شهرية لشعب الثانوية ومسارات البكالوريا الأربعة.',
      },
    ],
  },
  capabilities: {
    sectionTitle: 'كيف تعمل معافر؟',
    sectionSubtitle:
      'تجربة تعليمية وتجارية مصممة لاحتياجات الطالب والمعلم في مصر بدون تعقيد.',
    items: [
      {
        term: 'محاضرة وباقة',
        title: 'اشترِ بالمحاضرة أو بالباقة الشهرية',
        description:
          'اختر محاضرة واحدة لتجربة الشرح، أو باقة شهرية تضم محاضرات متتالية داخل الكورس، بعد مشاهدة المعاينة المجانية.',
      },
      {
        term: 'المحفظة',
        title: 'محفظة مسبقة الدفع بالجنيه المصري',
        description:
          'شحن المحفظة إلكترونياً أو بأكواد الشحن المعتمدة لشراء المحاضرات والباقات فوراً وبشفافية كاملة.',
      },
      {
        term: 'اختبار وشرط اجتياز',
        title: 'اختبارات ذكية وبنوك أسئلة علمية',
        description:
          'أسئلة اختيار من متعدد وصواب وخطأ مع عرض واضح للمعادلات الرياضية والفيزيائية وقياس فوري لمستوى الطالب.',
      },
      {
        term: 'أسئلة المحاضرة',
        title: 'تفاعل مباشر مع المعلم داخل المحاضرة',
        description:
          'اسأل معلمك على أي جزئية في المحاضرة لتظهر الإجابة لجميع الطلاب الحاصلين على صلاحية الوصول للمحاضرة.',
      },
    ],
  },
  systemHealth: {
    sectionTitle: 'تفاصيل الاتصال',
    apiLabel: 'خادم الواجهة البرمجية (API)',
    databaseLabel: 'قاعدة البيانات (PostgreSQL)',
    timestampLabel: 'آخر تحقق',
    sourceLabel: 'المسار الموثّق',
    endpointPath: 'GET /health',
    databaseStates: {
      up: 'متصلة',
      down: 'متوقفة',
      unknown: 'غير معروفة',
    },
    states: {
      loading: {
        badge: 'جارٍ التحقق...',
        headline: 'جارٍ فحص اتصال الخادم وقاعدة البيانات عبر المسار الموثّق',
        apiStatus: 'جارٍ الفحص',
        databaseStatus: 'جارٍ الفحص',
      },
      ok: {
        badge: 'النظام يعمل بكفاءة',
        headline: 'جميع الخدمات الحيوية متصلة وتعمل بشكل طبيعي',
        apiStatus: 'متصل',
      },
      degraded: {
        badge: 'خدمة متأثرة جزئياً',
        headlineDatabaseDown:
          'الخادم مستجيب لكن قاعدة البيانات غير متاحة حالياً',
        headlineDatabaseUp:
          'الخادم يعمل بحالة متأثرة جزئياً رغم اتصال قاعدة البيانات',
        apiStatus: 'متصل',
      },
      unreachable: {
        badge: 'تعذر الوصول للخادم',
        apiStatus: 'غير متاح',
        reasons: {
          network_error: 'تعذر فتح اتصال بالخادم الخلفي.',
          invalid_response: 'استجابة الحالة غير مطابقة لعقد البيانات المعتمد.',
          unexpected_status: 'الخادم أعاد رمز استجابة غير متوقع.',
        },
      },
    },
    timestampUnavailable: 'غير متوفر حالياً',
  },
  auth: {
    sectionTitle: 'الدخول إلى حسابك',
    signedInTitle: 'الجلسة النشطة',
    loadingMessage: 'جارٍ التحقق من حالة الجلسة عبر الخادم...',
    unauthenticatedHeadline: 'ابدأ رحلتك في معافر بحساب جوجل',
    unauthenticatedDescription:
      'سجّل دخولك بأمان عبر جوجل لفتح حسابك ومتابعة المحاضرات والباقات وحفظ تقدمك الدراسي.',
    signInWithGoogleCta: 'تسجيل الدخول بحساب جوجل',
    signOutCta: 'تسجيل الخروج',
    signingOutLabel: 'جارٍ تسجيل الخروج...',
    retryCta: 'إعادة المحاولة',
    roleLabel: 'الدور',
    onboardingLabel: 'استكمال البيانات',
    roles: {
      STUDENT: 'طالب',
      TEACHER: 'معلم',
      ADMIN: 'مسؤول',
    },
    onboardingStates: {
      completed: 'مكتمل',
      pending: 'بانتظار استكمال البيانات',
    },
    badges: {
      guest: 'زائر',
      active: 'جلسة نشطة',
      loading: 'جارٍ الفحص',
      error: 'تعذر التحقق',
    },
    errors: {
      googleCancelled:
        'تم إلغاء تسجيل الدخول عبر جوجل. يمكنك المحاولة مرة أخرى في أي وقت.',
      networkError:
        'تعذر الاتصال بخادم الجلسات حالياً. تأكد من تشغيل الخادم وأعد المحاولة.',
      unexpectedError:
        'تعذر التحقق من حالة الجلسة الحالية. حاول مرة أخرى بعد لحظات.',
      signOutFailed: 'تعذر إتمام تسجيل الخروج الآن. حاول مرة أخرى.',
    },
    routes: {
      continueOnboardingCta: 'استكمال بيانات الحساب',
      goToStudentHomeCta: 'الدخول إلى صفحة الطالب',
      goToTeacherApplyCta: 'صفحة تقديم المعلم',
      goToTeacherDashboardCta: 'لوحة تحكم المعلم',
      goToAdminCta: 'لوحة تحكم المسؤول',
    },
  },
  workspace: {
    homeLink: 'الرئيسية',
    studentHomeLink: 'حساب الطالب',
    teacherDashboardLink: 'لوحة المعلم',
    adminPortalLink: 'بوابة المسؤول',
    devicesLink: 'الأجهزة المسجّلة',
    signOutCta: 'تسجيل الخروج',
    signingOutLabel: 'جارٍ تسجيل الخروج...',
    loadingSession: 'جارٍ التحقق من الجلسة النشطة...',
    sessionError: 'تعذر التحقق من الجلسة الحالية. حاول إعادة المحاولة.',
    retryCta: 'إعادة المحاولة',
  },
  onboarding: {
    pageTitle: 'استكمال بيانات الحساب',
    pageSubtitle:
      'اختر مسارك على منصة معافر وأدخل بياناتك الأساسية لفتح حسابك.',
    rolePromptTitle: 'كيف ستستخدم منصة معافر؟',
    rolePromptSubtitle: 'اختر الدور المناسب للمتابعة إلى الخطوة التالية.',
    studentPathTitle: 'أنا طالب بالثانوية العامة أو البكالوريا',
    studentPathSummary:
      'سجّل اسمك الثلاثي وأرقام التواصل والصف الدراسي والشعبة أو المسار لفتح صفحة الطالب.',
    studentPathBadge: 'مسار الطالب',
    teacherPathTitle: 'أنا معلم وأرغب في الانضمام للتدريس',
    teacherPathSummary:
      'انتقل إلى بوابة تقديم طلب انضمام معلم لمراجعة المستندات وصلاحيات التدريس.',
    teacherPathBadge: 'مسار المعلم',
    studentForm: {
      title: 'بيانات الطالب الأساسية',
      subtitle:
        'تُحفظ البيانات لتنظيم الكورسات المناسبة لصفك وشعبتك وتواصل ولي الأمر.',
      fullNameLabel: 'الاسم الكامل باللغة العربية',
      fullNamePlaceholder: 'مثال: أحمد محمد علي',
      phoneLabel: 'رقم هاتف الطالب (مصري)',
      phonePlaceholder: '01012345678',
      phoneHint:
        'يُحفظ غير موثّق الآن، ويُطلب توثيقه عبر واتساب قبل أول عملية شحن أو شراء.',
      parentPhoneLabel: 'رقم هاتف ولي الأمر (مصري)',
      parentPhonePlaceholder: '01198765432',
      gradeLabel: 'الصف الدراسي',
      gradePlaceholder: 'اختر الصف الدراسي',
      trackLabel: 'الشعبة أو المسار',
      trackPlaceholder: 'اختر الشعبة أو المسار',
      selectGradeFirstHint:
        'اختر الصف الدراسي أولاً لعرض الشعب والمسارات المتاحة.',
      noTracksForGradeHint:
        'لا توجد شعب أو مسارات متاحة لهذا الصف الدراسي حالياً.',
      invalidTrackSelectionError:
        'يرجى اختيار شعبة أو مسار متاح للصف الدراسي المحدد.',
      generalSystemGroupLabel: 'شعب الثانوية العامة',
      baccalaureateSystemGroupLabel: 'مسارات البكالوريا المصرية',
      governorateLabel: 'المحافظة',
      governoratePlaceholder: 'اختر المحافظة',
      submitCta: 'حفظ البيانات ودخول المنصة',
      submittingLabel: 'جارٍ حفظ البيانات...',
    },
    teacherConfirm: {
      title: 'تأكيد التسجيل بصفة معلم',
      description:
        'بتأكيد هذا الاختيار سيتم توجيهك إلى بوابة طلب انضمام المعلم تمهيداً لرفع المستندات ومراجعتها من إدارة المنصة.',
      requirementsHeading:
        'ما يُطلب في نموذج طلب انضمام المعلم (المرحلة القادمة):',
      requirements: [
        'صورة بطاقة الرقم القومي للتحقق من الهوية.',
        'المواد والصفوف الدراسية المطلوب الحصول على صلاحية تدريس لها.',
        'سنوات الخبرة وفيديو تجريبي قصير للشرح.',
        'رقم هاتف للتواصل والمراجعة من المسؤول.',
      ],
      confirmCta: 'متابعة إلى بوابة تقديم المعلم',
      confirmingLabel: 'جارٍ التوجيه...',
      backToChoiceCta: 'العودة لاختيار الدور',
    },
    errors: {
      loadCatalogFailed: 'تعذر تحميل قائمة الصفوف والشعب الدراسية.',
      submitFailed: 'تعذر حفظ البيانات. تأكد من صحة الحقول وأعد المحاولة.',
      alreadyCompleted: 'تم استكمال بيانات هذا الحساب مسبقاً.',
      networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
    },
  },
  studentHome: {
    pageTitle: 'الصفحة الرئيسية للطالب',
    welcomePrefix: 'مرحباً بك،',
    profileHeading: 'البيانات الدراسية والتواصل',
    devicesHeading: 'الأجهزة المسجّلة والحماية',
    fullNameLabel: 'الاسم الكامل',
    phoneLabel: 'رقم هاتف الطالب',
    parentPhoneLabel: 'رقم ولي الأمر',
    phoneUnverifiedBadge: 'غير موثّق بعد',
    phoneVerifiedBadge: 'موثّق',
    gradeLabel: 'الصف الدراسي',
    trackLabel: 'الشعبة / المسار',
    systemLabels: {
      GENERAL_SECONDARY: 'الثانوية العامة',
      BACCALAUREATE: 'البكالوريا المصرية',
    },
    governorateLabel: 'المحافظة',
    devicesCountLabel: 'الأجهزة النشطة المسجّلة',
    manageDevicesCta: 'إدارة الأجهزة المسجّلة',
    m0NoticeTitle: 'تم تفعيل حساب الطالب بنجاح',
    m0NoticeBody:
      'تم استكمال مرحلة التأسيس وإعداد ملفك الدراسي. سيتم إتاحة تصفح الكورسات والمحفظة وتوثيق الهاتف عبر واتساب في المراحل التالية.',
    loadingMessage: 'جارٍ تحميل ملف الطالب...',
    loadError: 'تعذر تحميل بيانات الطالب حالياً. حاول إعادة المحاولة.',
  },
  teacherApply: {
    pageTitle: 'طلب انضمام معلم',
    pageSubtitle:
      'احفظ بياناتك ومستنداتك كمسودة في أي وقت، ثم أرسل الطلب عند اكتماله لمراجعة فريق الإدارة.',
    exemptNote:
      'حسابات المعلمين معفاة من حد الجهازين الخاص بالطلاب ويمكنك استكمال الطلب من أكثر من جهاز.',
    loadingMessage: 'جارٍ تحميل بيانات طلب انضمام المعلم...',
    loadError: 'تعذر تحميل بيانات الطلب والكتالوج الدراسي حالياً.',
    backHomeCta: 'العودة إلى الرئيسية',
    statuses: {
      DRAFT: 'مسودة قيد الإعداد',
      SUBMITTED: 'مرسل للمراجعة',
      APPROVED: 'تمت الموافقة',
      REJECTED: 'يحتاج إلى مراجعة',
    },
    checklist: {
      heading: 'جاهزية الطلب للإرسال',
      readyCountLabel: 'مكتمل',
      completeLabel: 'مكتمل',
      pendingLabel: 'مطلوب',
      items: {
        phone: 'رقم الهاتف المصري للتواصل والمراجعة',
        yearsOfExperience: 'عدد سنوات الخبرة التدريسية',
        sampleVideoUrl: 'رابط فيديو شرح تجريبي (HTTPS)',
        requestedSelections: 'المواد والصفوف الدراسية المطلوبة',
        nationalIdDocument: 'صورة أو ملف بطاقة الرقم القومي (خاص)',
      },
    },
    form: {
      contactHeading: 'البيانات الأساسية وفيديو الشرح',
      contactSubtitle:
        'يمكنك حفظ أي جزء من هذه البيانات كمسودة والعودة لاستكمالها لاحقاً.',
      phoneLabel: 'رقم الهاتف المصري',
      phonePlaceholder: '01012345678',
      phoneHint: 'يراجعه المسؤول يدوياً للتواصل معك أثناء تقييم الطلب.',
      yearsOfExperienceLabel: 'سنوات الخبرة في التدريس',
      yearsOfExperiencePlaceholder: 'مثال: 6',
      sampleVideoUrlLabel: 'رابط فيديو الشرح التجريبي (HTTPS)',
      sampleVideoUrlPlaceholder: 'https://www.youtube.com/watch?v=...',
      sampleVideoUrlHint:
        'أدخل رابطاً آمناً يبدأ بـ https:// (مثل يوتيوب أو فيميو أو جوجل درايف).',
      selectionsHeading: 'المواد والصفوف الدراسية المطلوبة',
      selectionsSubtitle:
        'اختر المواد المتاحة لكل صف دراسي من مقررات الكتالوج الحالية.',
      selectionsEmptyCatalog:
        'لا توجد مواد مضافة في مقررات الكتالوج حالياً. يرجى التواصل مع الإدارة.',
      noSubjectsForGrade: 'لا توجد مقررات مواد متاحة لهذا الصف حالياً.',
      staleSelectionsTitle: 'بعض اختياراتك المحفوظة لم تعد متاحة في الكتالوج',
      staleSelectionsBody:
        'تمت إزالة المقرر المرتبط بهذه الاختيارات من الكتالوج. أزلها أو استبدلها قبل إرسال الطلب.',
      removeStaleSelectionCta: 'إزالة الاختيار',
      selectedCountLabel: 'الاختيارات المحددة',
      evidenceHeading: 'مستند بطاقة الرقم القومي (محفوظ بسرية تامة)',
      evidencePrivacyNote:
        'هذا المستند خاص بك وبفريق المراجعة فقط؛ لا يمكن لأي متقدم آخر أو زائر غير مسجّل الاطلاع عليه أو تحميله.',
      evidenceAcceptedTypesHint:
        'الصيغ المدعومة: JPG أو PNG أو WEBP أو PDF بحد أقصى 5 ميجابايت.',
      maxFileSizeBadgeLabel: 'الحد الأقصى 5 م.ب',
      kilobyteUnit: 'ك.ب',
      megabyteUnit: 'م.ب',
      uploadDocumentLabel: 'رفع مستند الرقم القومي',
      replaceDocumentLabel: 'استبدال المستند',
      uploadingLabel: 'جارٍ رفع المستند بأمان...',
      viewDocumentCta: 'معاينة المستند المحفوظ',
      deleteDocumentCta: 'حذف المستند',
      deletingDocumentLabel: 'جارٍ الحذف...',
      confirmDeleteDocumentLabel: 'هل تريد حذف مستند الرقم القومي من المسودة؟',
      confirmDeleteDocumentAction: 'تأكيد الحذف',
      cancelDeleteDocumentAction: 'إلغاء',
      fileNameLabel: 'اسم الملف',
      fileSizeLabel: 'الحجم',
      uploadedAtLabel: 'تاريخ الرفع',
      saveDraftCta: 'حفظ المسودة',
      savingDraftLabel: 'جارٍ حفظ المسودة...',
      submitCta: 'إرسال الطلب للمراجعة',
      submittingLabel: 'جارٍ إرسال الطلب...',
      rejectionFeedbackTitle: 'ملاحظات الإدارة على الطلب السابق',
    },
    submittedView: {
      heading: 'حالة طلب انضمام المعلم',
      description:
        'الطلب محفوظ الآن بحالة مرسل للمراجعة لدى فريق الإدارة ولا يمكن تعديله أثناء الفحص.',
      approvedNotice: 'تمت الموافقة على طلبك ومنحك صلاحيات التدريس المحددة.',
      rejectedNotice:
        'تمت مراجعة الطلب وأُعيد للتعديل. راجع ملاحظات المسؤول أدناه ثم افتح المسودة للتعديل وإعادة الإرسال.',
      rejectedReasonLabel: 'سبب الرفض وملاحظات المراجعة',
      reviewedAtLabel: 'تاريخ المراجعة',
      returnToDraftCta: 'العودة إلى المسودة وتعديل الطلب',
      returningToDraftLabel: 'جارٍ فتح المسودة للتعديل...',
      submittedAtLabel: 'تاريخ الإرسال',
      phoneLabel: 'رقم الهاتف',
      yearsOfExperienceLabel: 'سنوات الخبرة',
      yearsUnit: 'سنة',
      sampleVideoLabel: 'رابط فيديو الشرح التجريبي',
      openVideoCta: 'فتح رابط الفيديو',
      selectionsLabel: 'المواد والصفوف المطلوبة',
      nationalIdLabel: 'مستند الرقم القومي الخاص',
      viewPrivateDocumentCta: 'فتح المستند المحفوظ',
    },
    notices: {
      draftSaved:
        'تم حفظ مسودة الطلب بنجاح. يمكنك العودة لاستكمالها في أي وقت.',
      documentUploaded: 'تم رفع وحفظ مستند الرقم القومي في المسودة بنجاح.',
      documentRemoved: 'تم حذف مستند الرقم القومي من المسودة.',
      submittedSuccess: 'تم إرسال طلب انضمام المعلم للمراجعة بنجاح.',
      returnedToDraft:
        'تم إرجاع الطلب إلى حالة المسودة. يمكنك تعديل الحقول أو المستند وإعادة الإرسال.',
    },
    errors: {
      saveFailed: 'تعذر حفظ مسودة الطلب. تحقق من البيانات وأعد المحاولة.',
      submitFailed: 'تعذر إرسال الطلب للمراجعة حالياً.',
      returnToDraftFailed: 'تعذر فتح المسودة للتعديل حالياً. حاول مرة أخرى.',
      incompleteBeforeSubmit:
        'يرجى استكمال جميع البيانات والمستندات المطلوبة قبل إرسال الطلب.',
      invalidCatalogSelection:
        'توجد اختيارات مواد وصفوف غير متاحة في الكتالوج الحالي. راجع الاختيارات المحددة.',
      unsupportedFileType:
        'نوع الملف غير مدعوم. يرجى اختيار صورة (JPG/PNG/WEBP) أو ملف PDF.',
      fileTooLarge: 'حجم الملف يتجاوز الحد الأقصى المسموح (5 ميجابايت).',
      uploadFailed:
        'تعذر رفع مستند الرقم القومي. تأكد من صحة الملف وحاول مجدداً.',
      deleteDocumentFailed: 'تعذر حذف مستند الرقم القومي من المسودة.',
      networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
      notEditable: 'تم إرسال هذا الطلب مسبقاً ولا يمكن تعديله.',
    },
  },
  teacherDashboard: {
    pageTitle: 'لوحة تحكم المعلم',
    pageSubtitle:
      'تم اعتماد حسابك وتوثيق هاتفك يدوياً. يمكنك الاطلاع على صلاحيات التدريس الممنوحة لك أدناه.',
    badge: 'معلم معتمد',
    loadingMessage: 'جارٍ تحميل لوحة تحكم المعلم...',
    loadError: 'تعذر تحميل لوحة تحكم المعلم حالياً. حاول إعادة المحاولة.',
    profileHeading: 'بيانات الاعتماد والتواصل',
    displayNameLabel: 'اسم المعلم',
    emailLabel: 'البريد الإلكتروني',
    phoneLabel: 'رقم الهاتف المصري',
    phoneVerifiedBadge: 'موثّق يدوياً',
    phoneUnverifiedBadge: 'غير موثّق',
    yearsOfExperienceLabel: 'سنوات الخبرة التدريسية',
    yearsUnit: 'سنة',
    approvedAtLabel: 'تاريخ الاعتماد',
    permissionsHeading: 'صلاحيات التدريس المعتمدة',
    permissionsSubtitle:
      'المواد والصفوف الدراسية التي اعتمدتها إدارة المنصة لتتمكن من إنشاء كورسات لها.',
    permissionsCountLabel: 'الصلاحيات الممنوحة',
    permissionGrantedAtLabel: 'تاريخ المنح',
    emptyPermissions: 'لا توجد صلاحيات تدريس نشطة مسجلة لهذا الحساب حالياً.',
    nextStepsHeading: 'إنشاء الكورسات والمحاضرات',
    nextStepsBody:
      'يمكنك الآن إنشاء مسودات الكورسات وتنظيم وحداتها ومحاضراتها وتحديد المعاينات المجانية وأسعار المحاضرات المدفوعة من محرر الكورس، وستُضاف عناصر الفيديو والملفات والاختبارات لاحقاً.',
  },
  teacherCourses: {
    sectionHeading: 'الكورسات ومسودات التدريس',
    sectionSubtitle:
      'أنشئ مسودة كورس لمقرر مادة مشمول بصلاحيات التدريس الحالية واختر العام الدراسي المناسب، ثم افتحها لاستكمال بياناتها.',
    coursesCountLabel: 'عدد الكورسات',
    openCreateFormCta: 'إنشاء مسودة كورس جديد',
    closeCreateFormCta: 'إغلاق النموذج',
    createFormHeading: 'مسودة كورس جديدة',
    createFormSubtitle:
      'اختر مقرر المادة المسموح به والعام الدراسي، ثم أدخل عنوان الكورس لحفظ المسودة.',
    emptyCourses:
      'لم تنشئ أي مسودات كورسات بعد. ابدأ بإنشاء أول مسودة كورس لمقرراتك المعتمدة.',
    noPermittedOfferingsTitle: 'لا توجد مقررات متاحة لإنشاء كورس حالياً',
    noPermittedOfferingsBody:
      'تحتاج إلى صلاحية تدريس نشطة تطابق مقرر مادة مسجّلاً في الكتالوج الدراسي قبل إنشاء كورس جديد.',
    academicYearLabel: 'العام الدراسي',
    offeringLabel: 'مقرر المادة (المادة / الصف / الشعبة)',
    selectOfferingPlaceholder: 'اختر مقرر المادة المسموح به',
    titleLabel: 'عنوان الكورس',
    titlePlaceholder: 'مثال: الفيزياء الحديثة — المراجعة الشاملة',
    descriptionLabel: 'وصف الكورس (اختياري)',
    descriptionPlaceholder:
      'نبذة مختصرة للطلاب حول محاور الكورس وأهدافه التعليمية...',
    descriptionHint: 'يمكن تركه فارغاً أو تعديله لاحقاً أثناء تجهيز المسودة.',
    createSubmitCta: 'حفظ مسودة الكورس',
    creatingLabel: 'جارٍ حفظ المسودة...',
    cancelCreateCta: 'إلغاء',
    openForEditCta: 'فتح للتعديل',
    openCreatedCourseCta: 'فتح المسودة للتعديل',
    updatedAtLabel: 'آخر تحديث',
    createdAtLabel: 'تاريخ الإنشاء',
    statuses: {
      DRAFT: 'مسودة',
      IN_REVIEW: 'قيد المراجعة',
      PUBLISHED: 'منشور',
      REJECTED: 'مرفوض للتعديل',
      UNPUBLISHED: 'غير منشور',
    },
    systemLabels: {
      GENERAL_SECONDARY: 'الثانوية العامة',
      BACCALAUREATE: 'البكالوريا المصرية',
    },
    editor: {
      pageTitle: 'تعديل مسودة الكورس',
      pageSubtitle:
        'حدّث عنوان الكورس ووصفه ومقرر المادة والعام الدراسي قبل تنظيم الوحدات والمحاضرات.',
      backToDashboardCta: 'العودة إلى لوحة تحكم المعلم',
      loadingMessage: 'جارٍ تحميل بيانات مسودة الكورس...',
      loadError: 'تعذر تحميل بيانات الكورس حالياً. حاول إعادة المحاولة.',
      notFoundTitle: 'مسودة الكورس غير موجودة',
      notFoundBody:
        'تعذر العثور على الكورس المطلوب أو قد لا يكون تابعاً لحسابك.',
      formHeading: 'بيانات مسودة الكورس',
      saveChangesCta: 'حفظ التعديلات',
      savingChangesLabel: 'جارٍ حفظ التعديلات...',
      nonDraftReadOnlyNotice:
        'هذا الكورس لم يعد في حالة المسودة، ولا يمكن تعديل بياناته الأساسية من هذه الشاشة.',
      revokedOfferingNotice:
        'تم سحب صلاحية التدريس لمقرر المادة الحالي لهذا الكورس؛ يمكنك تعديل العنوان والوصف والعام الدراسي مع الإبقاء على المقرر الحالي أو اختيار مقرر آخر مشمول بصلاحياتك.',
      revokedOfferingTag: 'مقرر المسودة الحالي (الصلاحية مسحوبة)',
      summaryHeading: 'ملخص الكورس المحفوظ',
      subjectLabel: 'المادة الدراسية',
      gradeLabel: 'الصف الدراسي',
      trackLabel: 'الشعبة أو المسار',
      systemLabel: 'النظام التعليمي',
      statusLabel: 'الحالة',
      sectionsCountLabel: 'الوحدات المحفوظة',
      lecturesCountLabel: 'المحاضرات المحفوظة',
      minLecturePriceLabel: 'الحد الأدنى لسعر المحاضرة',
      nextStepsHeading: 'بناء هيكل الكورس',
      nextStepsBody:
        'نظّم الوحدات والمحاضرات وحدّد المعاينات المجانية وأسعار المحاضرات المدفوعة أدناه؛ وسيُتاح رفع الفيديوهات والملفات وبناء الاختبارات داخل كل محاضرة في الخطوة التالية.',
    },
    moderation: {
      heading: 'حالة المراجعة والنشر',
      progressLabel: 'الكورسات المعتمدة من الإدارة',
      progressDivider: '/',
      autoPublishUnlockedBadge: 'النشر الفوري مفعّل',
      reviewRequiredHint:
        'يتطلب أول 3 كورسات موافقة الإدارة قبل النشر، وبعدها تُنشر الكورسات الجديدة فور إرسالها.',
      autoPublishHint:
        'أتممت 3 كورسات معتمدة من الإدارة؛ إرسال هذا الكورس سينشره مباشرة للطلاب.',
      submitForReviewCta: 'إرسال الكورس للمراجعة',
      submittingForReviewLabel: 'جارٍ الإرسال للمراجعة...',
      publishNowCta: 'إرسال ونشر الكورس فوراً',
      publishingNowLabel: 'جارٍ النشر...',
      inReviewNotice:
        'هذا الكورس قيد المراجعة لدى الإدارة ولا يمكن تعديله حالياً.',
      rejectedNotice:
        'رفضت الإدارة هذا الكورس. أعده إلى مسودة لتعديل البيانات أو الهيكل ثم أعد إرساله.',
      rejectionReasonLabel: 'ملاحظات الإدارة (سبب الرفض)',
      previousRejectionHeading: 'سبب الرفض السابق للمراجعة',
      returnToDraftCta: 'إرجاع إلى مسودة للتعديل',
      returningToDraftLabel: 'جارٍ الإرجاع إلى مسودة...',
      publishedNotice:
        'الكورس منشور ومتاح الآن في صفحته العامة. يمكنك إضافة وحدات ومحاضرات جديدة فوراً دون إعادة مراجعة.',
      viewPublicPageCta: 'عرض صفحة الكورس العامة',
      unpublishCta: 'إيقاف نشر الكورس',
      unpublishingLabel: 'جارٍ إيقاف النشر...',
      teacherUnpublishedNotice:
        'أوقفت نشر هذا الكورس مؤقتاً، وهو مخفي حالياً عن الزوار ويمكنك إعادة نشره.',
      adminUnpublishedNotice:
        'أوقفت الإدارة نشر هذا الكورس، ولا يمكن إعادة نشره من حساب المعلم.',
      unpublishReasonLabel: 'سبب إيقاف النشر',
      republishCta: 'إعادة نشر الكورس',
      republishingLabel: 'جارٍ إعادة النشر...',
      submittedAtLabel: 'تاريخ الإرسال',
      publishedAtLabel: 'تاريخ النشر',
      reviewedAtLabel: 'تاريخ المراجعة',
      unpublishedAtLabel: 'تاريخ إيقاف النشر',
    },
    outline: {
      heading: 'هيكل الكورس (الوحدات والمحاضرات)',
      subtitle:
        'أضف وحدات الكورس ورتّب المحاضرات داخل كل وحدة، وحدّد المعاينات المجانية وأسعار المحاضرات المدفوعة.',
      sectionsCountLabel: 'عدد الوحدات',
      lecturesCountLabel: 'إجمالي المحاضرات',
      minPriceBadgeLabel: 'الحد الأدنى للمحاضرة المدفوعة',
      readOnlyNotice: 'هيكل الكورس للعرض فقط بعد خروج الكورس من حالة المسودة.',
      publishedAddOnlyNotice:
        'الكورس منشور: يمكنك إضافة وحدات ومحاضرات جديدة لتظهر فوراً للزوار، بينما تبقى المحاضرات الحالية وتعديلها للعرض فقط.',
      emptyOutline:
        'لم تُضف أي وحدات بعد. أضف أول وحدة دراسية لبدء تنظيم محاضرات الكورس.',
      lectureUnpublishedBadge: 'موقوفة من الإدارة',
      lectureUnpublishReasonPrefix: 'سبب الإيقاف:',
      currencyUnit: 'ج.م',
      piasterUnit: 'قرش',
      addSectionHeading: 'إضافة وحدة جديدة',
      sectionTitleLabel: 'عنوان الوحدة',
      sectionTitlePlaceholder:
        'مثال: الوحدة الأولى — التيار الكهربي وقانون أوم',
      addSectionCta: 'إضافة الوحدة',
      addingSectionLabel: 'جارٍ إضافة الوحدة...',
      sectionOrderLabel: 'وحدة',
      sectionLecturesCountLabel: 'محاضرات',
      editSectionCta: 'تعديل الوحدة',
      editSectionTitleLabel: 'تعديل عنوان الوحدة',
      saveSectionCta: 'حفظ الوحدة',
      savingSectionLabel: 'جارٍ الحفظ...',
      cancelCta: 'إلغاء',
      moveSectionUpLabel: 'تحريك الوحدة لأعلى',
      moveSectionDownLabel: 'تحريك الوحدة لأسفل',
      emptySectionLectures: 'لا توجد محاضرات داخل هذه الوحدة بعد.',
      addLectureCta: 'إضافة محاضرة',
      closeAddLectureCta: 'إغلاق النموذج',
      addLectureHeading: 'محاضرة جديدة داخل الوحدة',
      editLectureCta: 'تعديل المحاضرة',
      editLectureHeading: 'تعديل بيانات المحاضرة',
      lectureTitleLabel: 'عنوان المحاضرة',
      lectureTitlePlaceholder: 'مثال: شرح قانون أوم وحل مسائل كتاب المدرسة',
      pricingModeLabel: 'نوع المحاضرة والتسعير',
      paidLectureOption: 'محاضرة مدفوعة',
      freePreviewOption: 'معاينة مجانية',
      freePreviewBadge: 'معاينة مجانية',
      freePreviewHint:
        'تُفتح المعاينة المجانية لأي زائر للمنصة دون شراء أو توثيق رقم الهاتف، ولا يُسجّل لها سعر.',
      priceEgpLabel: 'سعر المحاضرة (بالجنيه المصري)',
      priceEgpPlaceholder: 'مثال: 25 أو 25.50',
      priceMinimumHintPrefix: 'الحد الأدنى للمحاضرة المدفوعة حالياً:',
      pricePiastersPreviewLabel: 'القيمة المحفوظة بالقروش:',
      saveNewLectureCta: 'حفظ المحاضرة',
      savingLectureLabel: 'جارٍ حفظ المحاضرة...',
      saveLectureChangesCta: 'حفظ تعديل المحاضرة',
      moveLectureUpLabel: 'تحريك المحاضرة لأعلى',
      moveLectureDownLabel: 'تحريك المحاضرة لأسفل',
      videos: {
        toggleItemsCta: 'محتوى المحاضرة',
        closeItemsCta: 'إخفاء المحتوى',
        itemsCountLabel: 'عناصر',
        heading: 'عناصر المحاضرة (الفيديوهات والملفات والاختبارات)',
        emptyItems:
          'لا توجد فيديوهات أو ملفات مرفقة أو اختبارات داخل هذه المحاضرة بعد.',
        addVideoHeading: 'رفع فيديو جديد مباشرة إلى Bunny Stream',
        titleLabel: 'عنوان الفيديو',
        titlePlaceholder: 'مثال: الجزء الأول — شرح شدة التيار الكهربي',
        fileLabel: 'اختر ملف الفيديو',
        acceptedTypesHint:
          'يُرفع الفيديو مباشرة من متصفحك إلى Bunny Stream (MP4، WEBM، MOV، MKV، AVI، MPEG بحد أقصى 5 جيجابايت).',
        uploadCta: 'رفع الفيديو',
        uploadingCta: 'جارٍ رفع الفيديو...',
        uploadProgressLabel: 'تقدم الرفع المباشر',
        processingProgressLabel: 'تقدم المعالجة والتشفير',
        drmWaitingHint:
          'جارٍ إتمام المعالجة وتجهيز حماية MediaCage DRM؛ يتاح التشغيل فور الجاهزية.',
        drmReadyBadge: 'حماية DRM جاهزة',
        durationLabel: 'المدة',
        fileNameLabel: 'الملف',
        previewCta: 'معاينة الفيديو',
        openingPreviewLabel: 'جارٍ تجهيز المعاينة...',
        closePreviewCta: 'إغلاق المعاينة',
        previewHeading: 'معاينة الفيديو المحمي',
        previewDrmNotice:
          'بث محمي عبر Bunny Stream (MediaCage DRM + رابط موقّع قصير الأجل).',
        refreshStatusCta: 'تحديث الحالة',
        refreshingStatusLabel: 'جارٍ التحديث...',
        retryUploadCta: 'إعادة الرفع',
        retryingUploadLabel: 'جارٍ إعادة الرفع...',
        moveItemUpLabel: 'تحريك عنصر المحاضرة لأعلى',
        moveItemDownLabel: 'تحريك عنصر المحاضرة لأسفل',
        statuses: {
          UPLOADING: 'جارٍ الرفع',
          PROCESSING: 'قيد المعالجة',
          READY: 'جاهز للتشغيل',
          FAILED: 'فشل الرفع أو المعالجة',
        },
        notices: {
          uploadedToProcessing:
            'اكتمل رفع الفيديو مباشرة إلى Bunny Stream وبدأت المعالجة وتجهيز الحماية.',
          statusSynced: 'تم تحديث حالة الفيديو من مزوّد البث.',
          itemsReordered: 'تم حفظ الترتيب الجديد لعناصر المحاضرة.',
        },
        errors: {
          titleRequired:
            'يرجى إدخال عنوان للفيديو لا يقل عن حرفين ولا يتجاوز 160 حرفاً.',
          fileRequired: 'يرجى اختيار ملف فيديو قبل بدء الرفع.',
          emptyFile: 'ملف الفيديو المحدد فارغ ولا يمكن رفعه.',
          unsupportedMimeType:
            'صيغة ملف الفيديو غير مدعومة. الصيغ المدعومة: MP4، WEBM، MOV، MKV، AVI، MPEG.',
          fileTooLarge:
            'حجم ملف الفيديو يتجاوز الحد الأقصى المسموح به (5 جيجابايت).',
          directUploadFailed:
            'تعذر إتمام رفع الفيديو مباشرة إلى Bunny Stream. يمكنك إعادة الرفع على نفس العنصر دون تكرار.',
          uploadAborted: 'تم إيقاف رفع الفيديو قبل اكتماله.',
          videoNotReady:
            'الفيديو غير جاهز للمعاينة بعد؛ انتظر اكتمال المعالجة وتجهيز حماية DRM.',
          retryNotAllowed:
            'لا يمكن إعادة رفع الفيديو أثناء المعالجة أو بعد جاهزيته للتشغيل.',
          providerUnavailable:
            'خدمة Bunny Stream غير متاحة أو غير مهيأة حالياً. حاول مرة أخرى لاحقاً.',
          notEditable:
            'لا يمكن تعديل عناصر المحاضرة بعد خروج الكورس من حالة المسودة.',
          notFound: 'المحاضرة أو عنصر الفيديو المطلوب غير موجود.',
          actionFailed: 'تعذر تنفيذ العملية على عنصر الفيديو. حاول مرة أخرى.',
          networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
        },
      },
      attachments: {
        typeBadge: 'ملف PDF',
        addAttachmentHeading: 'إرفاق ملف PDF مباشرة إلى Bunny Storage',
        titleLabel: 'عنوان الملف المرفق',
        titlePlaceholder: 'مثال: ملزمة شرح قانون أوم وأسئلة المحاضرة',
        fileLabel: 'اختر ملف PDF',
        acceptedTypesHint:
          'يُرفع الملف مباشرة من متصفحك إلى Bunny Storage بصيغة PDF فقط وبحد أقصى 50 ميجابايت.',
        uploadCta: 'رفع ملف PDF',
        uploadingCta: 'جارٍ رفع الملف...',
        uploadProgressLabel: 'تقدم رفع الملف',
        fileNameLabel: 'الملف',
        fileSizeLabel: 'الحجم',
        kilobyteUnit: 'ك.ب',
        megabyteUnit: 'م.ب',
        openCta: 'فتح ملف PDF',
        openingLabel: 'جارٍ تجهيز الرابط...',
        closeAccessLinkCta: 'إغلاق الرابط',
        signedAccessNotice:
          'رابط موقّع قصير الأجل عبر Bunny CDN؛ لا يعمل الوصول العام المباشر للملف بدون توثيق.',
        openSignedLinkFallbackCta: 'فتح الملف في نافذة جديدة',
        retryUploadCta: 'إعادة رفع الملف',
        retryingUploadLabel: 'جارٍ إعادة الرفع...',
        statuses: {
          UPLOADING: 'جارٍ الرفع',
          READY: 'جاهز للفتح',
          FAILED: 'فشل الرفع',
        },
        notices: {
          uploadedReady: 'تم رفع ملف PDF وحفظه بنجاح داخل المحاضرة.',
        },
        errors: {
          titleRequired:
            'يرجى إدخال عنوان للملف المرفق لا يقل عن حرفين ولا يتجاوز 160 حرفاً.',
          fileRequired: 'يرجى اختيار ملف PDF قبل بدء الرفع.',
          emptyFile: 'ملف PDF المحدد فارغ ولا يمكن رفعه.',
          unsupportedMimeType:
            'يُسمح فقط بإرفاق ملفات PDF صالحة (application/pdf).',
          fileTooLarge:
            'حجم ملف PDF يتجاوز الحد الأقصى المسموح به (50 ميجابايت).',
          directUploadFailed:
            'تعذر إتمام رفع ملف PDF مباشرة إلى Bunny Storage. يمكنك إعادة المحاولة على نفس العنصر.',
          uploadAborted: 'تم إيقاف رفع ملف PDF قبل اكتماله.',
          attachmentNotReady:
            'ملف PDF غير جاهز للفتح بعد؛ تأكد من اكتمال الرفع أولاً.',
          uploadIncomplete:
            'لم يصل ملف PDF إلى وحدة التخزين بشكل كامل بعد. يرجى إعادة المحاولة.',
          fileReadFailed: 'تعذّرت قراءة ملف PDF. أعد اختياره وحاول مرة أخرى.',
          invalidUploadedFile:
            'الملف المرفوع إلى وحدة التخزين ليس ملف PDF صالحاً.',
          retryNotAllowed:
            'انتهت محاولة الرفع أو بدأت محاولة أخرى. حدّث المحاضرة لعرض الحالة الحالية.',
          storageUnavailable:
            'خدمة Bunny Storage غير متاحة أو غير مهيأة حالياً. حاول مرة أخرى لاحقاً.',
          notEditable:
            'لا يمكن تعديل عناصر المحاضرة بعد خروج الكورس من حالة المسودة.',
          notFound: 'المحاضرة أو عنصر المرفق المطلوب غير موجود.',
          actionFailed: 'تعذر تنفيذ العملية على ملف PDF. حاول مرة أخرى.',
          networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
        },
      },
      quizzes: {
        typeBadge: 'اختبار',
        addQuizCta: 'إضافة اختبار جديد',
        closeAddQuizCta: 'إغلاق نموذج الاختبار',
        addQuizHeading: 'إنشاء اختبار جديد داخل المحاضرة',
        editQuizCta: 'تعديل الاختبار',
        closeEditQuizCta: 'إغلاق التعديل',
        editQuizHeading: 'تعديل إعدادات وأسئلة الاختبار',
        loadingQuizLabel: 'جارٍ تحميل الاختبار...',
        saveQuizCta: 'إنشاء الاختبار',
        saveQuizChangesCta: 'حفظ تعديلات الاختبار',
        savingQuizLabel: 'جارٍ حفظ الاختبار...',
        cancelCta: 'إلغاء',
        previewCta: 'معاينة الاختبار',
        closePreviewCta: 'إغلاق المعاينة',
        previewHeading: 'معاينة الاختبار للطلاب (RTL)',
        previewRtlBadge: 'عرض عربي RTL',
        showAnswerKeysCta: 'إظهار الإجابات الصحيحة',
        hideAnswerKeysCta: 'إخفاء الإجابات الصحيحة',
        correctAnswerBadge: 'الإجابة الصحيحة',
        titleLabel: 'عنوان الاختبار',
        titlePlaceholder: 'مثال: اختبار قصير على قانون أوم',
        settingsHeading: 'إعدادات الاختبار',
        passingScoreLabel: 'درجة النجاح (%)',
        passingScoreHint: 'من 1% إلى 100% (الافتراضي 50%).',
        timeLimitLabel: 'الحد الزمني بالدقائق (اختياري)',
        timeLimitPlaceholder: 'اتركه فارغاً ليكون بدون حد زمني',
        timeLimitHint: 'من 1 إلى 300 دقيقة، أو اتركه فارغاً لعدم تحديد وقت.',
        noTimeLimitLabel: 'بدون حد زمني',
        minutesUnit: 'دقيقة',
        shuffleQuestionsLabel: 'تبديل ترتيب الأسئلة عشوائياً',
        shuffleOptionsLabel: 'تبديل ترتيب الاختيارات عشوائياً',
        shuffleQuestionsBadge: 'تبديل الأسئلة',
        shuffleOptionsBadge: 'تبديل الاختيارات',
        enabledLabel: 'مفعّل',
        disabledLabel: 'غير مفعّل',
        questionsHeading: 'الأسئلة',
        singleQuestionUnit: 'سؤال',
        pluralQuestionsUnit: 'أسئلة',
        questionNumberPrefix: 'السؤال',
        questionTypeLabel: 'نوع السؤال',
        questionTypes: {
          MCQ: 'اختيار من متعدد (إجابة واحدة)',
          TRUE_FALSE: 'صح وخطأ',
        },
        promptLabel: 'نص السؤال',
        promptPlaceholder: 'اكتب نص السؤال بوضوح...',
        optionsHeading: 'الاختيارات وتحديد الإجابة الصحيحة',
        optionTextLabel: 'اختيار',
        optionPlaceholder: 'اكتب نص الاختيار...',
        optionLetters: ['أ', 'ب', 'ج', 'د', 'هـ', 'و'],
        trueOptionLabel: 'صح',
        falseOptionLabel: 'خطأ',
        selectCorrectOptionLabel: 'تحديد كإجابة صحيحة',
        addOptionCta: 'إضافة اختيار',
        removeOptionCta: 'حذف الاختيار',
        addMcqQuestionCta: 'إضافة سؤال اختيار من متعدد',
        addTrueFalseQuestionCta: 'إضافة سؤال صح وخطأ',
        removeQuestionCta: 'حذف السؤال',
        moveQuestionUpLabel: 'تحريك السؤال لأعلى',
        moveQuestionDownLabel: 'تحريك السؤال لأسفل',
        questionImageLabel: 'صورة السؤال (اختياري)',
        optionImageLabel: 'صورة الاختيار (اختياري)',
        removeImageCta: 'إزالة الصورة',
        uploadingImageLabel: 'جارٍ رفع الصورة...',
        imageAcceptedTypesHint:
          'تُرفع الصورة مباشرة إلى Bunny Storage بصيغ JPG أو PNG أو WEBP وبحد أقصى 5 ميجابايت.',
        questionImageAltPrefix: 'صورة السؤال',
        optionImageAltPrefix: 'صورة الاختيار',
        imageAttachedBadge: 'صورة مرفقة',
        latexHint:
          'يمكنك كتابة معادلات LaTeX بين $...$ أو \\(...\\) للمعادلات المضمنة، و $$...$$ أو \\[...\\] للسطر المنفصل.',
        liveMathPreviewLabel: 'معاينة المعادلات بالعربية (RTL)',
        notices: {
          createdSuccess: 'تم إنشاء الاختبار وحفظه داخل المحاضرة بنجاح.',
          updatedSuccess: 'تم حفظ تعديلات الاختبار بنجاح.',
        },
        errors: {
          titleRequired:
            'يرجى إدخال عنوان للاختبار لا يقل عن حرفين ولا يتجاوز 160 حرفاً.',
          invalidPassingScore:
            'درجة النجاح يجب أن تكون عدداً صحيحاً من 1 إلى 100.',
          invalidTimeLimit:
            'الحد الزمني يجب أن يكون عدداً صحيحاً من 1 إلى 300 دقيقة أو فارغاً.',
          questionsRequired: 'يجب إضافة سؤال واحد على الأقل للاختبار.',
          promptRequired: 'يرجى إدخال نص السؤال (من حرف واحد إلى 2000 حرفاً).',
          optionTextRequired:
            'يرجى إدخال نص الاختيار أو إرفاق صورة له (في الاختيار من متعدد).',
          mcqOptionsCount:
            'سؤال الاختيار من متعدد يجب أن يحتوي على من 2 إلى 6 اختيارات.',
          trueFalseOptionsCount:
            'سؤال الصح والخطأ يجب أن يحتوي على اختيارين بالضبط.',
          answerKeyRequired: 'يجب تحديد إجابة صحيحة واحدة بالضبط لكل سؤال.',
          emptyImageFile: 'ملف الصورة المحدد فارغ ولا يمكن رفعه.',
          unsupportedImageMimeType:
            'صيغة الصورة غير مدعومة. الصيغ المسموحة: JPG، PNG، WEBP.',
          imageFileTooLarge:
            'حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميجابايت).',
          imageFileReadFailed:
            'تعذّرت قراءة ملف الصورة. أعد اختياره وحاول مرة أخرى.',
          imageDirectUploadFailed:
            'تعذر رفع الصورة مباشرة إلى Bunny Storage. حاول مرة أخرى.',
          imageUploadAborted: 'تم إيقاف رفع الصورة قبل اكتماله.',
          imageUploadIncomplete:
            'لم يصل ملف الصورة إلى وحدة التخزين بشكل كامل بعد.',
          imageInvalidUploadedFile:
            'الملف المرفوع إلى وحدة التخزين ليس صورة صالحة أو لا يطابق الصيغة المحددة.',
          imageStorageUnavailable:
            'خدمة تخزين الصور (Bunny Storage) غير متاحة أو غير مهيأة حالياً.',
          imageNotReady:
            'بعض الصور المرفقة غير جاهزة أو لا تنتمي لهذه المحاضرة. أعد رفعها أو أزلها.',
          imageUploadInProgress:
            'يرجى انتظار اكتمال رفع الصور الجارية قبل حفظ الاختبار.',
          notEditable:
            'لا يمكن تعديل الاختبار بعد خروج الكورس من حالة المسودة.',
          notFound: 'المحاضرة أو عنصر الاختبار المطلوب غير موجود.',
          actionFailed: 'تعذر حفظ أو تحميل الاختبار. حاول مرة أخرى.',
          networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
        },
      },
      notices: {
        sectionAdded: 'تمت إضافة الوحدة إلى هيكل الكورس بالترتيب المحفوظ.',
        sectionUpdated: 'تم تحديث بيانات الوحدة بنجاح.',
        sectionsReordered: 'تم حفظ الترتيب الجديد للوحدات.',
        lectureAdded: 'تمت إضافة المحاضرة إلى الوحدة وحفظ ترتيبها بنجاح.',
        lectureUpdated: 'تم حفظ تعديلات المحاضرة بنجاح.',
        lecturesReordered: 'تم حفظ الترتيب الجديد للمحاضرات داخل الوحدة.',
      },
      errors: {
        invalidSectionTitle:
          'يرجى إدخال عنوان للوحدة لا يقل عن حرفين ولا يتجاوز 160 حرفاً.',
        invalidLectureTitle:
          'يرجى إدخال عنوان للمحاضرة لا يقل عن حرفين ولا يتجاوز 160 حرفاً.',
        priceRequired:
          'يرجى إدخال سعر المحاضرة المدفوعة، أو اختيار المعاينة المجانية.',
        invalidPriceFormat:
          'يرجى إدخال سعر صالح بالجنيه المصري (مثل 25 أو 25.50).',
        priceMustBePositive: 'سعر المحاضرة المدفوعة يجب أن يكون أكبر من صفر.',
        priceSubPiaster:
          'السعر يجب أن يكون بحد أقصى خانتين عشريتين (قروش صحيحة دون كسور).',
        priceOverflow: 'السعر المدخل يتجاوز الحد الأقصى المسموح به.',
        priceBelowMinimumPrefix: 'السعر أقل من الحد الأدنى المسموح به للمنصة:',
        freePreviewNoPrice:
          'المعاينة المجانية لا تقبل سعراً؛ أزل السعر أو اختر محاضرة مدفوعة.',
        actionFailed:
          'تعذر تنفيذ التعديل على هيكل الكورس. تحقق من البيانات وحاول مجدداً.',
        notEditable: 'لا يمكن تعديل هيكل الكورس بعد خروجه من حالة المسودة.',
        notFound: 'الكورس أو العنصر المطلوب غير موجود.',
        networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
      },
    },
    notices: {
      createdSuccess:
        'تم حفظ مسودة الكورس بنجاح وإضافتها إلى لوحة تحكم المعلم.',
      updatedSuccess: 'تم حفظ تعديلات مسودة الكورس بنجاح.',
      submittedForReviewSuccess: 'تم إرسال الكورس إلى الإدارة للمراجعة بنجاح.',
      autoPublishedSuccess: 'تم نشر الكورس فوراً وإتاحة صفحته العامة للزوار.',
      returnedToDraftSuccess:
        'تمت إعادة الكورس إلى حالة المسودة؛ يمكنك التعديل وإعادة الإرسال.',
      unpublishedSuccess: 'تم إيقاف نشر الكورس وإخفاؤه عن الزوار.',
      republishedSuccess: 'تمت إعادة نشر الكورس وإتاحة صفحته العامة.',
    },
    errors: {
      loadError: 'تعذر تحميل قائمة الكورسات والمقررات المتاحة حالياً.',
      createFailed: 'تعذر حفظ مسودة الكورس. تحقق من البيانات وحاول مجدداً.',
      updateFailed: 'تعذر حفظ تعديلات الكورس. تحقق من البيانات وحاول مجدداً.',
      offeringRequired: 'يرجى اختيار مقرر مادة صالح مشمول بصلاحيات التدريس.',
      invalidAcademicYear: 'يرجى اختيار عام دراسي صالح بصيغة مثل 2026/2027.',
      invalidTitle:
        'يرجى إدخال عنوان للكورس لا يقل عن 3 أحرف ولا يتجاوز 160 حرفاً.',
      invalidDescription: 'وصف الكورس يجب ألا يتجاوز 2000 حرفاً.',
      emptyUpdate: 'يرجى تحديد حقل واحد على الأقل للتحديث.',
      notFound: 'مسودة الكورس المطلوبة غير موجودة.',
      permissionRequired:
        'لا تمتلك صلاحية تدريس معتمدة لمقرر المادة المختار حالياً.',
      invalidOffering: 'مقرر المادة المحدد غير متاح في الكتالوج الدراسي.',
      notEditable: 'لا يمكن تعديل هذا الكورس بعد خروجه من حالة المسودة.',
      invalidTransition: 'لا يمكن تنفيذ هذا الإجراء في الحالة الحالية للكورس.',
      republishForbidden:
        'أوقفت الإدارة نشر هذا الكورس ولا يمكن إعادة نشره من المعلم.',
      moderationFailed: 'تعذر تحديث حالة نشر الكورس. حاول مرة أخرى.',
      networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
    },
  },
  teacherProfile: {
    heading: 'صفحتي العامة',
    view: 'عرض صفحتي',
    bio: 'نبذة عنك',
    introVideoUrl: 'رابط الفيديو التعريفي',
    hint: 'تظهر النبذة والرابط للزوار فور الحفظ. اترك الحقل فارغًا لإزالته.',
    save: 'حفظ التغييرات',
    saving: 'جارٍ الحفظ…',
    saved: 'تم تحديث صفحتك العامة.',
    failed: 'تعذّر حفظ التغييرات. حاول مرة أخرى.',
    invalidUrl: 'أدخل رابط HTTPS صالحًا للفيديو التعريفي.',
    watch: 'شاهد الفيديو التعريفي',
    courses: 'الكورسات المنشورة',
    empty: 'لم ينشر المعلم أي كورسات بعد.',
    error: 'تعذّر عرض صفحة المعلم حالياً',
    retry: 'أعد تحميل الصفحة للمحاولة مرة أخرى.',
  },
  publicCourse: {
    metadataFallbackTitle: 'كورس تعليمي — معافر',
    metadataFallbackDescription:
      'استعرض وحدات ومحاضرات الكورس على منصة معافر للثانوية العامة.',
    homeLink: 'الرئيسية',
    teacherLabel: 'المعلم',
    unnamedTeacher: 'معلم في معافر',
    academicYearLabel: 'العام الدراسي',
    systemLabels: {
      GENERAL_SECONDARY: 'الثانوية العامة',
      BACCALAUREATE: 'البكالوريا المصرية',
    },
    sectionsCountLabel: 'وحدات',
    lecturesCountLabel: 'محاضرات',
    freePreviewsCountLabel: 'معاينة مجانية',
    outlineHeading: 'محتوى الكورس وهيكل المحاضرات',
    outlineSubtitle:
      'تنظيم الوحدات والمحاضرات المحددة من المعلم، بما يشمل المعاينات المجانية وعناصر كل محاضرة.',
    emptyOutline: 'لم تُضف وحدات أو محاضرات منشورة في هذا الكورس بعد.',
    sectionOrderLabel: 'الوحدة',
    emptySectionLectures: 'لا توجد محاضرات منشورة في هذه الوحدة حالياً.',
    freePreviewBadge: 'معاينة مجانية',
    currencyUnit: 'ج.م',
    lectureItemsCountLabel: 'عناصر',
    itemTypes: {
      VIDEO: 'فيديو',
      ATTACHMENT: 'ملف PDF',
      QUIZ: 'اختبار',
    },
    videoDurationMinutesUnit: 'دقيقة',
    quizQuestionsUnit: 'سؤال',
    itemReadyLabel: 'جاهز',
    itemPreparingLabel: 'قيد التجهيز',
    preview: {
      play: 'شاهد مجانًا',
      loading: 'جارٍ تحميل المعاينة…',
      close: 'إغلاق المعاينة',
      unavailable:
        'هذه المعاينة لم تعد متاحة. حدّث الصفحة لعرض المحاضرات المتاحة.',
      error: 'تعذّر تحميل المعاينة. حاول مرة أخرى.',
    },
    errorBadge: 'تعذر التحميل',
    errorTitle: 'تعذر عرض صفحة الكورس حالياً',
    errorDescription:
      'حدث خطأ مؤقت أثناء تحميل بيانات الكورس. حاول إعادة تحميل الصفحة أو العودة إلى الرئيسية.',
    backHomeCta: 'العودة إلى الرئيسية',
  },
  adminShell: {
    pageTitle: 'بوابة المسؤول',
    badge: 'صلاحية مسؤول',
    headline: 'حساب المسؤول مفعّل بنجاح',
    description:
      'يمكنك إدارة الكتالوج الأكاديمي ومراجعة طلبات انضمام المعلمين وإدارة صلاحيات التدريس المعتمدة من الأقسام أدناه. يتجاوز حساب المسؤول خطوة استكمال بيانات الطالب ويعفى من حد الأجهزة المسجّلة.',
    devicesCta: 'عرض الأجهزة المسجّلة لهذا الحساب',
    backHomeCta: 'العودة إلى الرئيسية',
    tabs: {
      catalog: 'الكتالوج الأكاديمي',
      teacherApplications: 'طلبات انضمام المعلمين',
      teachingPermissions: 'صلاحيات التدريس',
      courses: 'مراجعة الكورسات',
    },
  },
  adminCourses: {
    sectionTitle: 'مراجعة ونشر الكورسات',
    sectionSubtitle:
      'راجع الكورسات المرسلة، اعتمدها أو ارفضها مع توضيح الملاحظات، وتحكم في إيقاف أو إعادة نشر أي كورس أو محاضرة.',
    loadingMessage: 'جارٍ تحميل قائمة الكورسات...',
    loadError: 'تعذر تحميل قائمة الكورسات حالياً.',
    detailLoadError: 'تعذر تحميل تفاصيل الكورس المحدد.',
    emptyQueueMessage: 'لا توجد كورسات في هذا التصنيف حالياً.',
    selectPromptMessage:
      'اختر كورساً من القائمة لعرض هيكله وتفاصيله واتخاذ قرار المراجعة أو النشر.',
    tabs: {
      IN_REVIEW: 'قيد المراجعة',
      PUBLISHED: 'منشورة',
      REJECTED: 'مرفوضة للتعديل',
      UNPUBLISHED: 'غير منشورة',
    },
    statuses: {
      IN_REVIEW: 'قيد المراجعة',
      PUBLISHED: 'منشور',
      REJECTED: 'مرفوض للتعديل',
      UNPUBLISHED: 'غير منشور',
    },
    queue: {
      unnamedTeacher: 'معلم بدون اسم مسجّل',
      approvedCoursesLabel: 'معتمد سابقاً',
      sectionsLabel: 'وحدات',
      lecturesLabel: 'محاضرات',
      unpublishedLecturesLabel: 'محاضرات موقوفة',
      submittedAtLabel: 'تاريخ الإرسال',
      openDetailCta: 'مراجعة الكورس',
    },
    detail: {
      courseHeading: 'بيانات الكورس والمعلم',
      teacherLabel: 'المعلم',
      emailLabel: 'البريد الإلكتروني',
      approvedCountLabel: 'كورسات المعلم المعتمدة من الإدارة',
      offeringLabel: 'مقرر المادة',
      academicYearLabel: 'العام الدراسي',
      systemLabel: 'النظام التعليمي',
      descriptionLabel: 'وصف الكورس',
      noDescriptionLabel: 'لا يوجد وصف مسجّل.',
      submittedAtLabel: 'تاريخ الإرسال',
      reviewedAtLabel: 'تاريخ المراجعة',
      reviewedByLabel: 'تمت المراجعة بواسطة',
      adminApprovedAtLabel: 'تاريخ اعتماد الإدارة',
      publishedAtLabel: 'تاريخ النشر',
      unpublishedAtLabel: 'تاريخ إيقاف النشر',
      unpublishedByLabel: 'أوقف النشر بواسطة',
      unpublishReasonLabel: 'سبب إيقاف النشر',
      rejectionReasonLabel: 'سبب الرفض المسجّل',
      openPublicPageCta: 'فتح صفحة الكورس العامة',
      outlineHeading: 'هيكل الكورس والمحاضرات',
      emptyOutline: 'لم يضف المعلم وحدات أو محاضرات بعد.',
      emptySectionLectures: 'لا توجد محاضرات في هذه الوحدة.',
      freePreviewBadge: 'معاينة مجانية',
      currencyUnit: 'ج.م',
      lecturePublishedBadge: 'منشورة',
      lectureUnpublishedBadge: 'موقوفة من الإدارة',
      lectureItemsCountLabel: 'عناصر',
      unpublishReasonPlaceholder: 'سبب إيقاف نشر المحاضرة (اختياري)...',
      unpublishLectureCta: 'إيقاف نشر المحاضرة',
      unpublishingLectureLabel: 'جارٍ الإيقاف...',
      republishLectureCta: 'إعادة نشر المحاضرة',
      republishingLectureLabel: 'جارٍ إعادة النشر...',
    },
    actions: {
      decisionHeading: 'إجراءات المراجعة والنشر',
      approveCta: 'اعتماد ونشر الكورس',
      approvingLabel: 'جارٍ الاعتماد والنشر...',
      rejectHeading: 'أو رفض الكورس للتعديل',
      rejectionReasonLabel: 'سبب الرفض',
      rejectionReasonPlaceholder:
        'اكتب بوضوح التعديلات المطلوبة من المعلم قبل إعادة الإرسال...',
      rejectCta: 'رفض الكورس وإعادته للتعديل',
      rejectingLabel: 'جارٍ تسجيل الرفض...',
      unpublishHeading: 'إيقاف نشر الكورس إدارياً',
      unpublishReasonLabel: 'سبب إيقاف النشر (اختياري)',
      unpublishReasonPlaceholder: 'يظهر للمعلم كسبب لإيقاف النشر...',
      unpublishCta: 'إيقاف نشر الكورس',
      unpublishingLabel: 'جارٍ إيقاف النشر...',
      republishCta: 'إعادة نشر الكورس',
      republishingLabel: 'جارٍ إعادة النشر...',
    },
    notices: {
      approvedSuccess: 'تم اعتماد الكورس ونشره للطلاب بنجاح.',
      rejectedSuccess: 'تم رفض الكورس وحفظ الملاحظات ليتمكن المعلم من تعديله.',
      unpublishedSuccess: 'تم إيقاف نشر الكورس وإخفاؤه عن الزوار.',
      republishedSuccess: 'تمت إعادة نشر الكورس بنجاح.',
      lectureUnpublishedSuccess:
        'تم إيقاف نشر المحاضرة المحددة وإخفاؤها عن الزوار.',
      lectureRepublishedSuccess: 'تمت إعادة نشر المحاضرة المحددة بنجاح.',
    },
    errors: {
      rejectionReasonRequired: 'يرجى كتابة سبب واضح لرفض الكورس.',
      actionFailed: 'تعذر تنفيذ إجراء الإدارة على الكورس. حاول مرة أخرى.',
      networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
    },
  },
  adminTeacherApplications: {
    sectionTitle: 'مراجعة طلبات انضمام المعلمين',
    sectionSubtitle:
      'افتح الطلبات المرسلة لمراجعة بطاقة الرقم القومي وفيديو الشرح، ثم ثبّت التحقق اليدوي من الهاتف وحدد صلاحيات التدريس المعتمدة أو ارفض الطلب للتعديل.',
    loadingMessage: 'جارٍ تحميل طلبات انضمام المعلمين...',
    loadError: 'تعذر تحميل طلبات انضمام المعلمين حالياً.',
    detailLoadError: 'تعذر تحميل تفاصيل طلب الانضمام المحدد.',
    emptyQueueMessage: 'لا توجد طلبات انضمام معلمين في هذا التصنيف حالياً.',
    selectPromptMessage:
      'اختر طلب معلم من القائمة لعرض أدلته الخاصة وتنفيذ قرار المراجعة.',
    tabs: {
      SUBMITTED: 'مرسلة للمراجعة',
      APPROVED: 'معتمدة',
      REJECTED: 'مرفوضة للتعديل',
    },
    statuses: {
      DRAFT: 'مسودة قيد الإعداد',
      SUBMITTED: 'مرسل للمراجعة',
      APPROVED: 'معتمد',
      REJECTED: 'مرفوض للتعديل',
    },
    queue: {
      unnamedApplicant: 'متقدم بدون اسم مسجّل',
      requestedCountLabel: 'اختيارات مطلوبة',
      grantedCountLabel: 'صلاحيات ممنوحة',
      submittedAtLabel: 'تاريخ الإرسال',
      reviewedAtLabel: 'تاريخ المراجعة',
      openDetailCta: 'مراجعة الطلب',
      phoneVerifiedBadge: 'هاتف موثّق',
    },
    detail: {
      applicantHeading: 'تفاصيل المتقدم والأدلة الخاصة',
      emailLabel: 'البريد الإلكتروني',
      phoneLabel: 'رقم الهاتف المصري',
      yearsOfExperienceLabel: 'سنوات الخبرة',
      yearsUnit: 'سنة',
      submittedAtLabel: 'تاريخ الإرسال',
      reviewedAtLabel: 'تاريخ المراجعة',
      reviewedByLabel: 'تمت المراجعة بواسطة',
      sampleVideoLabel: 'فيديو الشرح التجريبي',
      openVideoCta: 'فتح رابط الفيديو',
      evidenceHeading: 'مستند بطاقة الرقم القومي (خاص)',
      evidencePrivacyNote:
        'مستند سري متاح للمسؤول أثناء المراجعة فقط عبر مسار محمي غير قابل للتخزين المؤقت.',
      openEvidenceCta: 'معاينة مستند الرقم القومي',
      noEvidenceLabel: 'لا يوجد مستند مرفق.',
      requestedSelectionsHeading: 'المواد والصفوف المطلوبة في الطلب',
      staleSelectionBadge: 'غير متاح حالياً في الكتالوج',
      grantedPermissionsHeading: 'صلاحيات التدريس الممنوحة',
      noGrantedPermissions: 'لم تُمنح صلاحيات تدريس لهذا الطلب.',
      managePermissionsCta: 'إدارة صلاحيات التدريس',
      rejectionReasonLabel: 'سبب الرفض المسجّل',
    },
    reviewForm: {
      decisionHeading: 'قرار المراجعة والتحقق اليدوي',
      phoneVerifyLabel: 'تم التواصل هاتفياً والتحقق يدوياً من رقم هاتف المتقدم',
      phoneVerifyHint:
        'يشترط تأكيد التحقق اليدوي من الهاتف قبل الموافقة على الطلب.',
      permissionsSelectHeading: 'صلاحيات التدريس المراد منحها (المادة والصف)',
      permissionsSelectHint:
        'حدد مادة وصفاً دراسياً واحداً على الأقل من الاختيارات المتاحة في الكتالوج.',
      selectedPermissionsCountLabel: 'الصلاحيات المحددة للموافقة',
      approveCta: 'الموافقة ومنح صلاحيات التدريس',
      approvingLabel: 'جارٍ تسجيل الموافقة...',
      rejectHeading: 'أو رفض الطلب وإعادته للمراجعة',
      rejectionReasonLabel: 'سبب الرفض وملاحظات التعديل',
      rejectionReasonPlaceholder:
        'اكتب بوضوح التعديلات المطلوبة (مثل وضوح مستند الرقم القومي أو رابط الفيديو)...',
      rejectCta: 'رفض الطلب وإعادته للتعديل',
      rejectingLabel: 'جارٍ تسجيل الرفض...',
    },
    notices: {
      approvedSuccess:
        'تمت الموافقة على الطلب، وتثبيت التحقق من الهاتف، ومنح صلاحيات التدريس المحددة بنجاح.',
      rejectedSuccess:
        'تم رفض الطلب وحفظ سبب الرفض ليتمكن المتقدم من التعديل وإعادة الإرسال.',
    },
    errors: {
      phoneCheckRequired:
        'يرجى تأكيد التحقق اليدوي من رقم هاتف المعلم قبل الموافقة.',
      permissionRequired:
        'يرجى تحديد صلاحية تدريس واحدة على الأقل قبل الموافقة.',
      rejectionReasonRequired:
        'يرجى كتابة سبب واضح للرفض لمساعدة المتقدم على تعديل طلبه.',
      actionFailed: 'تعذر حفظ قرار المراجعة. تحقق من البيانات وحاول مرة أخرى.',
      networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
    },
  },
  adminTeachingPermissions: {
    sectionTitle: 'إدارة صلاحيات التدريس بعد الاعتماد',
    sectionSubtitle:
      'استعرض صلاحيات التدريس الحالية لكل معلم معتمد وأضف مواد وصفوفاً دراسية جديدة أو اسحب صلاحية قائمة دون التأثير على باقي الصلاحيات.',
    loadingMessage: 'جارٍ تحميل قائمة المعلمين المعتمدين...',
    loadError: 'تعذر تحميل قائمة المعلمين المعتمدين حالياً.',
    detailLoadError: 'تعذر تحميل صلاحيات التدريس لهذا المعلم حالياً.',
    catalogLoadError:
      'تعذر تحميل خيارات المواد والصفوف من الكتالوج. يمكنك الاستمرار في استعراض وسحب الصلاحيات الحالية.',
    emptyTeachersMessage: 'لا يوجد معلمون معتمدون مسجلون في المنصة حالياً.',
    selectTeacherPrompt:
      'اختر معلماً معتمداً من القائمة لاستعراض صلاحيات التدريس الخاصة به وتعديلها.',
    teacherList: {
      unnamedTeacher: 'معلم بدون اسم مسجّل',
      permissionsCountLabel: 'صلاحيات نشطة',
      approvedAtLabel: 'تاريخ الاعتماد',
      manageCta: 'إدارة الصلاحيات',
    },
    detail: {
      teacherHeading: 'بيانات المعلم المعتمد',
      emailLabel: 'البريد الإلكتروني',
      phoneLabel: 'رقم الهاتف المصري',
      approvedAtLabel: 'تاريخ الاعتماد',
      activePermissionsHeading: 'صلاحيات التدريس الحالية',
      activePermissionsCountLabel: 'الصلاحيات النشطة',
      emptyPermissions: 'لا توجد صلاحيات تدريس نشطة لهذا المعلم حالياً.',
      grantedAtLabel: 'تاريخ المنح',
    },
    grantForm: {
      heading: 'منح صلاحية تدريس جديدة',
      hint: 'اختر الصف الدراسي ثم المادة المتاحة في الكتالوج لإضافتها إلى صلاحيات المعلم دون تغيير الصلاحيات الأخرى.',
      gradeLabel: 'الصف الدراسي',
      selectGradePlaceholder: 'اختر الصف الدراسي',
      subjectLabel: 'المادة الدراسية',
      selectSubjectPlaceholder: 'اختر المادة الدراسية',
      noSubjectsForGradeHint: 'لا توجد مواد متاحة لهذا الصف في الكتالوج حالياً.',
      emptyCatalogHint: 'لا توجد مواد وصفوف متاحة في الكتالوج الأكاديمي حالياً.',
      alreadyGrantedTag: 'ممنوحة بالفعل',
      submitCta: 'منح صلاحية التدريس',
      submittingLabel: 'جارٍ منح الصلاحية...',
    },
    revoke: {
      revokeCta: 'سحب الصلاحية',
      confirmRevokeLabel: 'تأكيد سحب هذه الصلاحية؟',
      confirmRevokeAction: 'تأكيد السحب',
      cancelCta: 'إلغاء',
      revokingLabel: 'جارٍ السحب...',
    },
    notices: {
      grantedSuccess: 'تم منح صلاحية التدريس الجديدة للمعلم بنجاح.',
      revokedSuccess: 'تم سحب صلاحية التدريس المحددة بنجاح.',
    },
    errors: {
      selectionRequired: 'يرجى اختيار الصف الدراسي والمادة الدراسية أولاً.',
      alreadyGranted: 'يمتلك المعلم صلاحية تدريس لهذه المادة والصف بالفعل.',
      actionFailed:
        'تعذر تحديث صلاحية التدريس. تحقق من البيانات وحاول مرة أخرى.',
      networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
    },
  },
  adminCatalog: {
    sectionTitle: 'إدارة الكتالوج الأكاديمي',
    sectionSubtitle:
      'تحكم في الصفوف والشعب الدراسية وروابطها، ثم حدد المواد ومقررات المواد المتاحة لكل صف وشعبة.',
    tabs: {
      gradesTracks: 'الصفوف والشعب',
      subjectsOfferings: 'المواد والمقررات',
    },
    common: {
      loadingMessage: 'جارٍ تحميل بيانات الكتالوج الأكاديمي...',
      loadError: 'تعذر تحميل بيانات الكتالوج الأكاديمي حالياً.',
      saveCta: 'حفظ التعديلات',
      savingLabel: 'جارٍ الحفظ...',
      cancelCta: 'إلغاء',
      editCta: 'تعديل',
      deleteCta: 'حذف',
      deletingLabel: 'جارٍ الحذف...',
      createCta: 'إضافة',
      creatingLabel: 'جارٍ الإضافة...',
      slugLabel: 'المعرّف المختصر (اختياري)',
      slugPlaceholder: 'مثال: secondary-1 أو physics',
      slugHint: 'يُنشأ تلقائياً إذا تُرك فارغاً (حروف إنجليزية صغيرة وشرطات).',
      sortOrderLabel: 'الترتيب',
      nameArLabel: 'الاسم بالعربية',
      systemLabel: 'النظام التعليمي',
      systemLabels: {
        GENERAL_SECONDARY: 'الثانوية العامة',
        BACCALAUREATE: 'البكالوريا المصرية',
      },
      studentCountLabel: 'طلاب مرتبطون',
      offeringCountLabel: 'مقررات مرتبطة',
      gradeCountLabel: 'صفوف مرتبطة',
      actionFailedError:
        'تعذر تنفيذ العملية. تأكد من صحة البيانات وحاول مجدداً.',
      networkError: 'تعذر الاتصال بالخادم حالياً. حاول مرة أخرى.',
      confirmDeleteLabel: 'هل تريد تأكيد الحذف؟',
      confirmDeleteAction: 'تأكيد الحذف',
    },
    grades: {
      heading: 'الصفوف الدراسية وارتباطاتها',
      createTitle: 'إضافة صف دراسي جديد',
      namePlaceholder: 'مثال: الصف الرابع التمهيدي',
      emptyMessage: 'لا توجد صفوف دراسية مسجلة حالياً.',
      pairedTracksLabel: 'الشعب والمسارات المرتبطة',
      noPairedTracks: 'لا توجد شعب أو مسارات مرتبطة بهذا الصف بعد.',
      associateTrackLabel: 'ربط شعبة أو مسار بهذا الصف',
      selectTrackPlaceholder: 'اختر الشعبة أو المسار',
      associateCta: 'ربط بالصف',
      associatingLabel: 'جارٍ الربط...',
      disassociateCta: 'فك الارتباط',
      allTracksPairedHint:
        'جميع الشعب والمسارات الحالية مرتبطة بهذا الصف بالفعل.',
      createdNotice: 'تمت إضافة الصف الدراسي بنجاح.',
      updatedNotice: 'تم تحديث بيانات الصف الدراسي بنجاح.',
      deletedNotice: 'تم حذف الصف الدراسي بنجاح.',
      pairedNotice: 'تم ربط الشعبة بالصف الدراسي بنجاح.',
      disassociatedNotice: 'تم فك ارتباط الشعبة عن الصف الدراسي.',
    },
    tracks: {
      heading: 'الشعب والمسارات',
      createTitle: 'إضافة شعبة أو مسار جديد',
      namePlaceholder: 'مثال: مسار الذكاء الاصطناعي',
      emptyMessage: 'لا توجد شعب أو مسارات مسجلة حالياً.',
      createdNotice: 'تمت إضافة الشعبة أو المسار بنجاح.',
      updatedNotice: 'تم تحديث بيانات الشعبة أو المسار بنجاح.',
      deletedNotice: 'تم حذف الشعبة أو المسار بنجاح.',
    },
    subjects: {
      heading: 'المواد الدراسية',
      createTitle: 'إضافة مادة دراسية جديدة',
      namePlaceholder: 'مثال: الفيزياء',
      emptyMessage: 'لا توجد مواد دراسية مضافة بعد. أضف أول مادة للبدء.',
      createdNotice: 'تمت إضافة المادة الدراسية بنجاح.',
      updatedNotice: 'تم تحديث المادة الدراسية بنجاح.',
      deletedNotice: 'تم حذف المادة الدراسية بنجاح.',
    },
    offerings: {
      heading: 'مقررات المواد حسب الصف والشعبة',
      createTitle: 'إضافة مقرر مادة جديد',
      subjectLabel: 'المادة الدراسية',
      selectSubjectPlaceholder: 'اختر المادة الدراسية',
      gradeLabel: 'الصف الدراسي',
      selectGradePlaceholder: 'اختر الصف الدراسي',
      trackLabel: 'الشعبة أو المسار',
      selectTrackPlaceholder: 'اختر الشعبة أو المسار',
      filterGradeLabel: 'تصفية حسب الصف',
      filterTrackLabel: 'تصفية حسب الشعبة',
      allGradesOption: 'جميع الصفوف',
      allTracksOption: 'جميع الشعب والمسارات',
      noTracksForGradeHint: 'لا توجد شعب مرتبطة بهذا الصف الدراسي بعد.',
      invalidGradeTrackError: 'يرجى اختيار صف وشعبة مرتبطين في الكتالوج.',
      emptyMessage: 'لا توجد مقررات مواد مطابقة للتصفية الحالية.',
      createdNotice: 'تمت إضافة مقرر المادة بنجاح.',
      updatedNotice: 'تم تحديث مقرر المادة بنجاح.',
      deletedNotice: 'تم حذف مقرر المادة بنجاح.',
    },
  },
  devicesSettings: {
    pageTitle: 'الأجهزة المسجّلة',
    pageSubtitle:
      'لحماية المحتوى الدراسي، يُسمح للطالب بتسجيل الدخول من جهازين نشطين كحد أقصى، مع إمكانية إزالة جهاز واحد كل 30 يوماً.',
    slotUsageLabel: 'الأجهزة النشطة',
    exemptBanner:
      'حسابك معفى من حد الجهازين ويمكنك تسجيل الدخول من عدة أجهزة بدون قيود.',
    loadingMessage: 'جارٍ تحميل قائمة الأجهزة المسجّلة...',
    emptyMessage: 'لا توجد أجهزة نشطة مسجّلة حالياً.',
    currentDeviceBadge: 'هذا الجهاز',
    lastActiveLabel: 'آخر نشاط',
    createdAtLabel: 'تاريخ التسجيل',
    removeButton: 'إزالة هذا الجهاز',
    confirmRemoveTitle: 'سيتم تسجيل خروج هذا الجهاز فوراً. هل تريد المتابعة؟',
    confirmRemoveAction: 'تأكيد الإزالة',
    cancelRemoveAction: 'إلغاء',
    removingLabel: 'جارٍ الإزالة...',
    cooldownActiveTitle: 'تم استخدام ميزة الإزالة الذاتية خلال آخر 30 يوماً',
    cooldownActiveBody:
      'لا يمكنك إزالة جهاز آخر ذاتياً قبل انتهاء مهلة الـ 30 يوماً. إذا كنت بحاجة عاجلة لنقل الحساب إلى جهاز جديد، يرجى التواصل مع الدعم الفني لطلب إعادة تعيين الأجهزة من المسؤول.',
    nextAvailableLabel: 'موعد الإتاحة القادم',
    removedSuccessMessage:
      'تمت إزالة الجهاز وإنهاء جلسته فوراً. يمكنك الآن استخدام خانة الجهاز المتاحة.',
    loadError: 'تعذر تحميل الأجهزة المسجّلة حالياً.',
    removeError: 'تعذر إزالة الجهاز. حاول مرة أخرى.',
  },
  deviceBlocked: {
    pageTitle: 'تم بلوغ الحد الأقصى للأجهزة',
    badge: 'حد الأجهزة (2 / 2)',
    headline: 'لا يمكن تسجيل الدخول على هذا الجهاز حالياً',
    description:
      'حساب الطالب مرتبط حالياً بجهازين نشطين. لإتاحة الدخول على هذا الجهاز، يمكنك إزالة أحد الجهازين المسجّلين أدناه (متاح مرة واحدة كل 30 يوماً).',
    activeDevicesHeading: 'الأجهزة المسجّلة النشطة حالياً',
    lastActiveLabel: 'آخر نشاط',
    removeDeviceCta: 'إزالة هذا الجهاز وفتح خانة',
    confirmRemoveAction: 'تأكيد إزالة الجهاز',
    cancelRemoveAction: 'إلغاء',
    removingLabel: 'جارٍ الإزالة...',
    cooldownTitle: 'لا يمكن إزالة جهاز جديد حالياً (فترة انتظار 30 يوماً)',
    cooldownSupportBody:
      'لقد قمت بإزالة جهاز ذاتياً خلال آخر 30 يوماً. للمساعدة وإعادة تعيين الأجهزة المسجّلة، يرجى التواصل مع الدعم الفني ليتولى المسؤول إعادة ضبط الأجهزة لحسابك.',
    nextAvailableLabel: 'الإتاحة القادمة للإزالة الذاتية',
    slotFreedTitle: 'تم تحرير خانة جهاز بنجاح',
    slotFreedDescription:
      'تم إنهاء جلسة الجهاز السابق وإتاحة خانة جديدة. يمكنك الآن تسجيل الدخول على هذا الجهاز.',
    signInNowCta: 'تسجيل الدخول على هذا الجهاز عبر جوجل',
    expiredTitle: 'انتهت صلاحية جلسة التحقق من الأجهزة',
    expiredDescription:
      'لإعادة فحص الأجهزة المسجّلة أو إزالة جهاز، ابدأ تسجيل الدخول بحساب جوجل مرة أخرى.',
    restartSignInCta: 'إعادة المحاولة بحساب جوجل',
    loadingMessage: 'جارٍ تحميل حالة الأجهزة المسجّلة...',
    loadError: 'تعذر تحميل قائمة الأجهزة. يرجى إعادة المحاولة.',
  },
  glossary: {
    sectionTitle: 'مسرد المنصة',
    hint: 'اختر المصطلح لمعرفة دوره داخل المنصة',
    activeLabel: 'محدد',
    items: [
      {
        id: 'lecture',
        term: 'محاضرة',
        title: 'وحدة التعلم والشراء الأساسية',
        definition:
          'تضم فيديو الشرح المحمي وملف PDF واختباراً إلكترونياً منظماً داخل الوحدة الدراسية.',
      },
      {
        id: 'package',
        term: 'باقة',
        title: 'مجموعة محاضرات بسعر موحّد',
        definition:
          'تجمع عدة محاضرات داخل الكورس بسعر موحّد، وتتيح أي محاضرة مضافة للباقة لمن لديه صلاحية الوصول إليها.',
      },
      {
        id: 'wallet',
        term: 'المحفظة',
        title: 'رصيد مسبق الدفع بالجنيه المصري',
        definition:
          'تُشحن إلكترونياً أو بأكواد الشحن المعتمدة لإتمام شراء المحاضرات والباقات فوراً.',
      },
      {
        id: 'preview',
        term: 'معاينة مجانية',
        title: 'شاهد أسلوب المعلم قبل الشراء',
        definition:
          'محاضرات متاحة لأي زائر دون شراء أو توثيق هاتف للتأكد من ملاءمة الشرح.',
      },
    ],
  },
  footer: {
    note: 'معافر — منصة الثانوية العامة المصرية',
  },
  errors: {
    notFound: {
      code: '404',
      badge: 'صفحة غير موجودة',
      title: 'الصفحة المطلوبة غير متوفرة',
      description:
        'الرابط الذي فتحته غير موجود في منصة معافر أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية.',
      backHomeCta: 'العودة إلى الرئيسية',
    },
    globalError: {
      code: '500',
      badge: 'خطأ غير متوقع',
      title: 'تعذر تحميل الصفحة حالياً',
      description:
        'حدث عطل مؤقت أثناء عرض الصفحة. حاول إعادة التحميل أو العودة إلى الصفحة الرئيسية.',
      retryCta: 'إعادة المحاولة',
      backHomeCta: 'العودة إلى الرئيسية',
    },
  },
};
