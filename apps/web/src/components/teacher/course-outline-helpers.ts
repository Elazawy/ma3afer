import {
  COURSE_ERROR_CODES,
  COURSE_OUTLINE_ERROR_CODES,
  ONBOARDING_ERROR_CODES,
  formatPiastersToEgpString,
  lectureTitleSchema,
  parseEgpInputToPiasters,
  type CourseLecture,
  type CreateSectionLectureInput,
  type UpdateSectionLectureInput,
} from '@ma3afer/shared';
import type { AppMessages } from '@/i18n';
import type {
  CourseLectureMutationApiResult,
  CourseOutlineMutationApiResult,
  CourseSectionMutationApiResult,
} from '@/lib/api/teacher-courses';

export type CourseOutlineCopy = AppMessages['teacherCourses']['outline'];

export interface LectureFormValues {
  title: string;
  isFree: boolean;
  priceEgp: string;
}

export type LectureFormFieldKey = 'title' | 'pricePiasters' | 'quizGateItemId';

export type LectureFormFieldErrors = Partial<
  Record<LectureFormFieldKey, string>
>;

export type AnyOutlineMutationFailure =
  | Extract<CourseSectionMutationApiResult, { ok: false }>
  | Extract<CourseLectureMutationApiResult, { ok: false }>
  | Extract<CourseOutlineMutationApiResult, { ok: false }>;

/**
 * Returns a new ID order with the item at `index` swapped up or down, or `null` at bounds.
 */
export function swapOrderIds(
  ids: readonly string[],
  index: number,
  direction: 'up' | 'down',
): string[] | null {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (
    index < 0 ||
    index >= ids.length ||
    targetIndex < 0 ||
    targetIndex >= ids.length
  ) {
    return null;
  }
  const next = [...ids];
  const current = next[index];
  const target = next[targetIndex];
  if (current === undefined || target === undefined) {
    return null;
  }
  next[index] = target;
  next[targetIndex] = current;
  return next;
}

/**
 * Formats an integer piaster Lecture price with the localized currency unit.
 */
export function formatLecturePriceDisplay(
  pricePiasters: number,
  currencyUnit: string,
): string {
  return `${formatPiastersToEgpString(pricePiasters)} ${currencyUnit}`;
}

/**
 * Formats a minimum Lecture price in both EGP and integer piasters.
 */
export function formatMinimumPriceDisplay(
  minPricePiasters: number,
  currencyUnit: string,
  piasterUnit: string,
): string {
  return `${formatPiastersToEgpString(minPricePiasters)} ${currencyUnit} (${minPricePiasters} ${piasterUnit})`;
}

/**
 * Formats the localized minimum Lecture price error message.
 */
export function formatMinimumPriceMessage(
  minPricePiasters: number,
  outlineCopy: CourseOutlineCopy,
): string {
  return `${outlineCopy.errors.priceBelowMinimumPrefix} ${formatMinimumPriceDisplay(minPricePiasters, outlineCopy.currencyUnit, outlineCopy.piasterUnit)}`;
}

function validatePaidEgpPrice(
  priceEgp: string,
  minLecturePricePiasters: number,
  outlineCopy: CourseOutlineCopy,
): { ok: true; piasters: number } | { ok: false; error: string } {
  const parsedPrice = parseEgpInputToPiasters(priceEgp);
  if (!parsedPrice.ok) {
    switch (parsedPrice.reason) {
      case 'empty':
        return { ok: false, error: outlineCopy.errors.priceRequired };
      case 'invalid_format':
        return { ok: false, error: outlineCopy.errors.invalidPriceFormat };
      case 'not_positive':
        return { ok: false, error: outlineCopy.errors.priceMustBePositive };
      case 'sub_piaster':
        return { ok: false, error: outlineCopy.errors.priceSubPiaster };
      case 'overflow':
        return { ok: false, error: outlineCopy.errors.priceOverflow };
    }
  }
  if (parsedPrice.piasters < minLecturePricePiasters) {
    return {
      ok: false,
      error: formatMinimumPriceMessage(minLecturePricePiasters, outlineCopy),
    };
  }
  return { ok: true, piasters: parsedPrice.piasters };
}

/**
 * Validates new Lecture form inputs and converts paid EGP text into exact integer piasters.
 */
export function validateLectureForm(
  values: LectureFormValues,
  minLecturePricePiasters: number,
  outlineCopy: CourseOutlineCopy,
):
  | { ok: true; data: CreateSectionLectureInput }
  | {
      ok: false;
      fieldErrors: LectureFormFieldErrors;
      formError: string | null;
    } {
  const fieldErrors: LectureFormFieldErrors = {};

  const parsedTitle = lectureTitleSchema.safeParse(values.title);
  if (!parsedTitle.success) {
    fieldErrors.title = outlineCopy.errors.invalidLectureTitle;
  }

  let resolvedPricePiasters: number | null = null;
  if (!values.isFree) {
    const priceCheck = validatePaidEgpPrice(
      values.priceEgp,
      minLecturePricePiasters,
      outlineCopy,
    );
    if (!priceCheck.ok) {
      fieldErrors.pricePiasters = priceCheck.error;
    } else {
      resolvedPricePiasters = priceCheck.piasters;
    }
  }

  if (fieldErrors.title || fieldErrors.pricePiasters || !parsedTitle.success) {
    return {
      ok: false,
      fieldErrors,
      formError: null,
    };
  }

  return {
    ok: true,
    data: {
      title: parsedTitle.data,
      isFree: values.isFree,
      pricePiasters: values.isFree ? null : resolvedPricePiasters,
    },
  };
}

/**
 * Validates Lecture edits while allowing title-only updates when a grandfathered paid price
 * below a newly raised platform minimum was left unchanged.
 */
export function validateLectureEditForm(
  values: LectureFormValues,
  existingLecture: CourseLecture,
  minLecturePricePiasters: number,
  outlineCopy: CourseOutlineCopy,
):
  | { ok: true; data: UpdateSectionLectureInput }
  | {
      ok: false;
      fieldErrors: LectureFormFieldErrors;
      formError: string | null;
    } {
  const parsedTitle = lectureTitleSchema.safeParse(values.title);
  if (!values.isFree && !existingLecture.isFree) {
    const parsedPrice = parseEgpInputToPiasters(values.priceEgp);
    const unchangedGrandfatheredPrice =
      parsedPrice.ok &&
      existingLecture.pricePiasters !== null &&
      parsedPrice.piasters === existingLecture.pricePiasters &&
      existingLecture.pricePiasters < minLecturePricePiasters;
    if (unchangedGrandfatheredPrice) {
      if (!parsedTitle.success) {
        return {
          ok: false,
          fieldErrors: { title: outlineCopy.errors.invalidLectureTitle },
          formError: null,
        };
      }
      return { ok: true, data: { title: parsedTitle.data } };
    }
  }

  return validateLectureForm(values, minLecturePricePiasters, outlineCopy);
}

/**
 * Maps a failed Section/Lecture/Reorder API response to localized `src/i18n` errors.
 */
export function mapOutlineMutationError(
  result: AnyOutlineMutationFailure,
  minLecturePricePiasters: number,
  outlineCopy: CourseOutlineCopy,
  options: { targetKind: 'section' | 'lecture'; isFree?: boolean } = {
    targetKind: 'lecture',
  },
): {
  fieldErrors: LectureFormFieldErrors;
  formError: string | null;
  updatedMinPricePiasters?: number;
} {
  const updatedMinPricePiasters =
    'minPricePiasters' in result &&
    typeof result.minPricePiasters === 'number' &&
    result.minPricePiasters > 0
      ? result.minPricePiasters
      : undefined;
  const effectiveMinPrice = updatedMinPricePiasters ?? minLecturePricePiasters;

  const fieldErrors: LectureFormFieldErrors = {};

  if (result.code === COURSE_OUTLINE_ERROR_CODES.LECTURE_PRICE_BELOW_MINIMUM) {
    fieldErrors.pricePiasters = formatMinimumPriceMessage(
      effectiveMinPrice,
      outlineCopy,
    );
    return { fieldErrors, formError: null, updatedMinPricePiasters };
  }

  if (result.code === COURSE_OUTLINE_ERROR_CODES.INVALID_LECTURE_PRICING) {
    fieldErrors.pricePiasters = options.isFree
      ? outlineCopy.errors.freePreviewNoPrice
      : outlineCopy.errors.priceRequired;
    return { fieldErrors, formError: null, updatedMinPricePiasters };
  }

  if (result.code === ONBOARDING_ERROR_CODES.VALIDATION_ERROR) {
    if (result.fieldErrors?.title) {
      fieldErrors.title =
        options.targetKind === 'section'
          ? outlineCopy.errors.invalidSectionTitle
          : outlineCopy.errors.invalidLectureTitle;
    }
    if (result.fieldErrors?.pricePiasters) {
      fieldErrors.pricePiasters = outlineCopy.errors.invalidPriceFormat;
    }
    if (result.fieldErrors?.quizGateItemId)
      fieldErrors.quizGateItemId = outlineCopy.invalidQuizGate;
    if (Object.keys(fieldErrors).length) {
      return { fieldErrors, formError: null, updatedMinPricePiasters };
    }
  }

  if (result.code === COURSE_ERROR_CODES.COURSE_NOT_EDITABLE) {
    return {
      fieldErrors,
      formError: outlineCopy.errors.notEditable,
      updatedMinPricePiasters,
    };
  }

  if (
    result.code === COURSE_ERROR_CODES.COURSE_NOT_FOUND ||
    result.code === COURSE_OUTLINE_ERROR_CODES.SECTION_NOT_FOUND ||
    result.code === COURSE_OUTLINE_ERROR_CODES.LECTURE_NOT_FOUND
  ) {
    return {
      fieldErrors,
      formError: outlineCopy.errors.notFound,
      updatedMinPricePiasters,
    };
  }

  if (result.status === 0) {
    return {
      fieldErrors,
      formError: outlineCopy.errors.networkError,
      updatedMinPricePiasters,
    };
  }

  return {
    fieldErrors,
    formError: outlineCopy.errors.actionFailed,
    updatedMinPricePiasters,
  };
}
