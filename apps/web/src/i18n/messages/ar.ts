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
    accountLabel: 'الحساب',
    tracksLabel: 'الصفوف والشعب',
    structureLabel: 'آلية الدراسة',
    healthLabel: 'حالة المنصة',
    statusBadge: 'RTL · PWA',
  },
  hero: {
    headline: 'محاضرات وباقات الثانوية العامة، منظّمة على قدر يومك الدراسي.',
    subheadline:
      'معافر يجمع الطالب بالمعلم في تجربة عربية صُمّمت من اليمين لليسار: معاينة مجانية قبل الشراء، محفظة مسبقة الدفع بالجنيه المصري، واختبارات إلكترونية تدعم المعادلات العلمية.',
    primaryCta: 'تابع جاهزية المنصة الآن',
    secondaryCta: 'تعرّف على هيكل المنصة',
  },
  catalogPreview: {
    sectionTitle: 'هيكلة المنهج المصري',
    sectionSubtitle:
      'تنظيم دقيق يبدأ من الصف الدراسي والشعبة ليصل الطالب مباشرة إلى المقرر المناسب دون تشتيت.',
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
    sectionTitle: 'كيف تعمل منظومة معافر',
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
    sectionTitle: 'حالة الخادم وقاعدة البيانات',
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
      goToAdminCta: 'لوحة تحكم المسؤول',
    },
  },
  workspace: {
    homeLink: 'الرئيسية',
    studentHomeLink: 'حساب الطالب',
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
    },
    submittedView: {
      heading: 'تم إرسال طلب انضمامك بنجاح',
      description:
        'الطلب محفوظ الآن بحالة مرسل للمراجعة لدى فريق الإدارة ولا يمكن تعديله أثناء الفحص.',
      approvedNotice: 'تمت الموافقة على طلبك ومنحك صلاحيات التدريس المحددة.',
      rejectedNotice: 'تمت مراجعة الطلب ويحتاج إلى تعديلات من إدارة المنصة.',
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
    },
    errors: {
      saveFailed: 'تعذر حفظ مسودة الطلب. تحقق من البيانات وأعد المحاولة.',
      submitFailed: 'تعذر إرسال الطلب للمراجعة حالياً.',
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
  adminShell: {
    pageTitle: 'بوابة المسؤول',
    badge: 'صلاحية مسؤول',
    headline: 'حساب المسؤول مفعّل بنجاح',
    description:
      'يمكنك إدارة الصفوف والشعب الدراسية والمواد ومقررات المواد مباشرة من لوحة الكتالوج أدناه. يتجاوز حساب المسؤول خطوة استكمال بيانات الطالب ويعفى من حد الأجهزة المسجّلة.',
    devicesCta: 'عرض الأجهزة المسجّلة لهذا الحساب',
    backHomeCta: 'العودة إلى الرئيسية',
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
    note: 'معافر — البنية التأسيسية لمنصة الثانوية العامة المصرية.',
    contractNote: 'واجهة عربية RTL-first متصلة بعقد OpenAPI موثّق.',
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
