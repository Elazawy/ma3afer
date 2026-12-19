import { useState, type FormEvent } from 'react';
import {
  MAX_PACKAGE_NAME_LENGTH,
  formatPiastersToEgpString,
  parseEgpInputToPiasters,
  saveCoursePackageInputSchema,
  type CoursePackage,
  type CourseSection,
  type TeacherCourse,
} from '@ma3afer/shared';
import {
  EgpPrice,
  indexLectureTitles,
} from '@/components/courses/course-display';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { saveCoursePackage } from '@/lib/api/teacher-courses';

interface CoursePackagesProps {
  course: TeacherCourse;
  sections: CourseSection[];
  packages: CoursePackage[];
  minPricePiasters: number;
  copy: AppMessages['teacherCourses'];
  apiBaseUrl?: string;
  onSave: (saved: CoursePackage) => void;
  onMinPriceUpdated: (minPricePiasters: number) => void;
}

export function CoursePackages({
  course,
  sections,
  packages,
  minPricePiasters,
  copy: { packages: copy, outline },
  apiBaseUrl,
  onSave,
  onMinPriceUpdated,
}: CoursePackagesProps) {
  const [editing, setEditing] = useState<CoursePackage | 'new' | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const current = editing === 'new' ? null : editing;
  const editable = course.status === 'DRAFT' || course.status === 'PUBLISHED';
  const lectureTitles = indexLectureTitles(sections);
  const minimumLabel = `${formatPiastersToEgpString(minPricePiasters)} ${outline.currencyUnit}`;

  function open(value: CoursePackage | 'new' | null) {
    setEditing(value);
    setSaved(false);
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const price = parseEgpInputToPiasters(String(form.get('price')));
    if (!price.ok) return setError(outline.errors.invalidPriceFormat);
    const input = saveCoursePackageInputSchema.safeParse({
      name: form.get('name'),
      pricePiasters: price.piasters,
      lectureIds: form.getAll('lectureIds'),
    });
    if (!input.success) {
      const field = input.error.issues[0]?.path[0];
      return setError(
        field === 'name' ? copy.invalidName : copy.invalidLectures,
      );
    }
    setError(null);
    setPending(true);
    const result = await saveCoursePackage(course.id, current?.id, input.data, {
      baseUrl: apiBaseUrl,
    });
    setPending(false);
    if (!result.ok) {
      if (result.code === 'PACKAGE_REMOVAL_BLOCKED') {
        return setError(copy.removalBlocked);
      }
      if (result.minPricePiasters) {
        onMinPriceUpdated(result.minPricePiasters);
        return setError(
          `${outline.errors.priceBelowMinimumPrefix} ${formatPiastersToEgpString(result.minPricePiasters)} ${outline.currencyUnit}`,
        );
      }
      return setError(
        result.status === 0 ? outline.errors.networkError : copy.failed,
      );
    }
    onSave(result.data);
    setEditing(null);
    setSaved(true);
  }

  if (!editable && !packages.length) return null;
  return (
    <section
      aria-labelledby="packages-heading"
      className="space-y-4 rounded-2xl border border-line bg-canvas p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="packages-heading" className="text-xl font-extrabold">
            {copy.heading}
          </h2>
          {editable && (
            <p className="mt-2 text-sm font-medium leading-loose text-muted">
              {lectureTitles.size ? copy.hint : copy.noLectures}
            </p>
          )}
        </div>
        {editable && lectureTitles.size > 0 && !editing && (
          <Button variant="outline" onClick={() => open('new')}>
            {copy.add}
          </Button>
        )}
      </div>
      {saved && (
        <p role="status" className="text-sm font-bold">
          {copy.saved}
        </p>
      )}
      {packages.map((pkg) => (
        <div
          key={pkg.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-subtle p-4"
        >
          <div className="min-w-0">
            <h3 className="font-extrabold wrap-anywhere">{pkg.name}</h3>
            <p className="mt-1 text-sm font-semibold wrap-anywhere text-muted">
              {pkg.lectureIds
                .map((id) => lectureTitles.get(id))
                .join(copy.separator)}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-bold">
              <EgpPrice
                piasters={pkg.pricePiasters}
                unit={outline.currencyUnit}
              />
            </span>
            {editable && !editing && (
              <Button
                variant="outline"
                size="sm"
                aria-label={`${copy.edit} ${pkg.name}`}
                onClick={() => open(pkg)}
              >
                {copy.edit}
              </Button>
            )}
          </div>
        </div>
      ))}
      {editable && editing && (
        <form onSubmit={submit} aria-busy={pending}>
          <fieldset
            disabled={pending}
            className="min-w-0 space-y-4 border-t border-line pt-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold">
                {copy.name}
                <input
                  name="name"
                  className="studio-field mt-2"
                  maxLength={MAX_PACKAGE_NAME_LENGTH}
                  defaultValue={current?.name}
                />
              </label>
              <div>
                <label className="text-sm font-semibold">
                  {copy.price}
                  <input
                    name="price"
                    inputMode="decimal"
                    dir="ltr"
                    className="studio-field mt-2 tabular-nums"
                    defaultValue={
                      current
                        ? formatPiastersToEgpString(current.pricePiasters)
                        : ''
                    }
                  />
                </label>
                <p className="mt-1 text-xs font-semibold text-muted">
                  {copy.minimum} {minimumLabel}
                </p>
              </div>
            </div>
            <fieldset className="space-y-3">
              <legend className="font-extrabold">{copy.lectures}</legend>
              {sections
                .filter((section) => section.lectures.length)
                .map((section) => (
                  <fieldset
                    key={section.id}
                    className="rounded-xl border border-line px-4 py-2"
                  >
                    <legend className="px-1 text-sm font-bold text-muted">
                      {section.title}
                    </legend>
                    {section.lectures.map((lecture) => (
                      <label
                        key={lecture.id}
                        className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold wrap-anywhere"
                      >
                        <input
                          type="checkbox"
                          name="lectureIds"
                          value={lecture.id}
                          className="size-5 shrink-0 accent-primary"
                          defaultChecked={current?.lectureIds.includes(
                            lecture.id,
                          )}
                        />
                        {lecture.title}
                        {!lecture.isPublished && (
                          <span className="text-accent">
                            {outline.lectureUnpublishedBadge}
                          </span>
                        )}
                      </label>
                    ))}
                  </fieldset>
                ))}
            </fieldset>
            {error && (
              <p role="alert" className="text-sm font-bold text-accent">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit">
                {pending ? outline.savingSectionLabel : copy.save}
              </Button>
              <Button variant="outline" onClick={() => open(null)}>
                {outline.cancelCta}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
