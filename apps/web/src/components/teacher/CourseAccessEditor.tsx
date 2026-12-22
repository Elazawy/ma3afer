import { useState, type FormEvent } from 'react';
import {
  accessEndDate,
  contentLimitsSchema,
  type ContentLimits,
  rechargeDateInCairo,
  type AccessExpiryBounds,
  type CoursePackage,
  type CourseSection,
  DEFAULT_VIEW_LIMIT,
  type SetViewLimit,
  type ViewLimitBounds,
  type TeacherCourse,
} from '@ma3afer/shared';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
} from '@/lib/api/json-request';

type Props = {
  course: TeacherCourse;
  sections: CourseSection[];
  packages: CoursePackage[];
  bounds: AccessExpiryBounds;
  viewBounds?: ViewLimitBounds;
  messages: AppMessages;
  apiBaseUrl?: string;
  onLimitsChanged: (limits: ContentLimits) => void;
  onRefreshLimits: () => void;
  onSaved: (
    target: Pick<SetViewLimit, 'targetType' | 'targetId'>,
    changes: { accessEndOffsetDays: number } | { viewLimit: number },
  ) => void;
};

export function CourseAccessEditor({
  course,
  sections,
  packages,
  bounds,
  viewBounds,
  messages,
  apiBaseUrl,
  onLimitsChanged,
  onRefreshLimits,
  onSaved,
}: Props) {
  const copy = messages.accessExpiry;
  const labels = messages.contentCodes.targetLabels;
  const [selected, setSelected] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'pending' | 'failed' | 'saved' | 'invalid'
  >('idle');
  const [viewStatus, setViewStatus] = useState<
    'idle' | 'pending' | 'failed' | 'saved' | 'invalid'
  >('idle');
  const pending = status === 'pending' || viewStatus === 'pending';
  const targets = [
    ...sections.flatMap((section) =>
      section.lectures
        .filter((l) => !l.isFree)
        .map((l) => ({
          targetType: 'LECTURE' as const,
          id: l.id,
          label: labels.LECTURE + ' · ' + section.title + ' · ' + l.title,
          viewLimit: l.viewLimit,
          offset: l.accessEndOffsetDays,
        })),
    ),
    ...packages.map((pkg) => ({
      targetType: 'PACKAGE' as const,
      id: pkg.id,
      label: labels.PACKAGE + ' · ' + pkg.name,
      viewLimit: pkg.viewLimit,
      offset: pkg.accessEndOffsetDays,
    })),
  ];
  const target = targets.find((t) => t.id === selected) ?? targets[0];
  if (!target) return null;
  const { targetType, id: targetId } = target;
  const end = (days = 0) => accessEndDate(course.academicYear, days);
  const earliest = end(-bounds.maxEarlyExpiryDays);
  const today = rechargeDateInCairo(new Date());
  const minimum = earliest > today ? earliest : today;
  const maximum = end(bounds.maxLateExpiryDays);

  function handleError(error?: { contentLimits?: ContentLimits }) {
    const limits = contentLimitsSchema.safeParse(error?.contentLimits);
    if (!limits.success) return 'failed';
    onLimitsChanged(limits.data);
    return 'invalid';
  }

  async function saveLimit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const viewLimit = Number(
      new FormData(event.currentTarget).get('viewLimit'),
    );
    // The Admin may have widened the range since this editor loaded.
    if (!Number.isInteger(viewLimit) || viewLimit < 1)
      return setViewStatus('invalid');
    const outsideRange =
      viewBounds &&
      (viewLimit < viewBounds.minViewLimit ||
        viewLimit > viewBounds.maxViewLimit);
    setViewStatus('pending');
    try {
      const { data, error } = await buildBrowserApiClient({
        baseUrl: apiBaseUrl,
      }).PUT('/teacher/courses/{courseId}/view-limit', {
        params: { path: { courseId: course.id } },
        body: { targetType, targetId, viewLimit },
        ...buildJsonRequestInit(),
      });
      if (!data) return setViewStatus(handleError(error));
      onSaved({ targetType, targetId }, data);
      if (outsideRange) onRefreshLimits();
      setViewStatus('saved');
    } catch {
      setViewStatus('failed');
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const day = String(new FormData(event.currentTarget).get('accessEndsOn'));
    if (!day) return setStatus('invalid');
    const body = {
      targetType,
      targetId,
      accessEndsOn: day === end() ? null : day,
    };
    setStatus('pending');
    try {
      const { data, error } = await buildBrowserApiClient({
        baseUrl: apiBaseUrl,
      }).PUT('/teacher/courses/{courseId}/access-expiry', {
        params: { path: { courseId: course.id } },
        body,
        ...buildJsonRequestInit(),
      });
      if (!data) return setStatus(handleError(error));
      onSaved(body, data);
      if (day < minimum || day > maximum) onRefreshLimits();
      setStatus('saved');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <section
      dir="rtl"
      aria-labelledby="access-heading"
      className="space-y-4 rounded-2xl border border-line bg-canvas p-5 sm:p-6"
    >
      <h2
        id="access-heading"
        className="flex items-center gap-2 text-xl font-extrabold"
      >
        <CalendarDays className="size-5 text-accent" aria-hidden />
        {copy.heading}
      </h2>
      <label className="block max-w-lg text-sm font-bold">
        {copy.target}
        <select
          className="studio-field mt-2"
          value={target.id}
          disabled={pending}
          onChange={(e) => {
            setSelected(e.target.value);
            setViewStatus('idle');
            setStatus('idle');
          }}
        >
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <form
        noValidate
        onSubmit={submit}
        aria-labelledby="expiry-heading"
        className="space-y-3 border-t border-line pt-4"
      >
        <h3 id="expiry-heading" className="font-extrabold">
          {copy.expiryHeading}
        </h3>
        <p className="max-w-prose text-sm leading-loose text-muted">
          {copy.hint}
        </p>
        <div className="min-w-0 max-w-xs">
          <label className="text-sm font-bold">
            {copy.lastDay}
            <input
              key={target.id + end(target.offset)}
              className="studio-field mt-2"
              name="accessEndsOn"
              aria-invalid={status === 'invalid'}
              aria-describedby={
                status === 'invalid' ? 'expiry-error' : undefined
              }
              dir="ltr"
              type="date"
              required
              min={minimum}
              max={maximum}
              disabled={pending}
              defaultValue={end(target.offset)}
              onChange={() => setStatus('idle')}
            />
          </label>
          {status === 'invalid' && (
            <p
              id="expiry-error"
              role="alert"
              className="mt-2 text-sm font-bold text-accent"
            >
              {copy.allowedDates}{' '}
              <bdi dir="ltr">
                {minimum} – {maximum}
              </bdi>
            </p>
          )}
          <p className="mt-2 text-xs text-muted">
            {copy.defaultDate} <bdi dir="ltr">{end()}</bdi>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="sm" disabled={pending}>
            {copy.save}
          </Button>
          {status === 'saved' && (
            <p className="text-sm font-bold" role="status">
              {copy.saved}
            </p>
          )}
          {status === 'failed' && (
            <p className="text-sm font-bold text-accent" role="alert">
              {copy.failed}
            </p>
          )}
        </div>
      </form>
      {viewBounds && (
        <form
          noValidate
          onSubmit={saveLimit}
          aria-labelledby="views-heading"
          className="space-y-3 border-t border-line pt-4"
        >
          <h3 id="views-heading" className="font-extrabold">
            {copy.viewsHeading}
          </h3>
          <label className="block text-sm font-bold">
            {copy.viewLimit}
            <input
              key={targetId}
              className="studio-field mt-2 max-w-40 block"
              name="viewLimit"
              type="number"
              dir="ltr"
              required
              min={viewBounds.minViewLimit}
              max={viewBounds.maxViewLimit}
              defaultValue={target.viewLimit ?? DEFAULT_VIEW_LIMIT}
              disabled={pending}
              aria-invalid={viewStatus === 'invalid'}
              aria-describedby={
                viewStatus === 'invalid'
                  ? 'view-limit-error view-limit-hint'
                  : 'view-limit-hint'
              }
              onChange={() => setViewStatus('idle')}
            />
          </label>
          {viewStatus === 'invalid' && (
            <p
              id="view-limit-error"
              role="alert"
              className="text-sm font-bold text-accent"
            >
              {copy.invalidLimit}
            </p>
          )}
          <p
            id="view-limit-hint"
            className="max-w-prose text-sm leading-loose text-muted"
          >
            {copy.viewHint
              .replace('{min}', String(viewBounds.minViewLimit))
              .replace('{max}', String(viewBounds.maxViewLimit))}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" type="submit" disabled={pending}>
              {copy.saveLimit}
            </Button>
            {viewStatus === 'saved' && (
              <p role="status" className="text-sm font-bold">
                {copy.limitSaved}
              </p>
            )}
            {viewStatus === 'failed' && (
              <p role="alert" className="text-sm font-bold text-accent">
                {copy.limitFailed}
              </p>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
