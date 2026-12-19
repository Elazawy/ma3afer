import { useState, type FormEvent } from 'react';
import {
  accessEndDate,
  rechargeDateInCairo,
  type AccessExpiryBounds,
  type CoursePackage,
  type CourseSection,
  type SetAccessExpiry,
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
  messages: AppMessages;
  apiBaseUrl?: string;
  onSaved: (target: SetAccessExpiry, offset: number) => void;
};

export function AccessExpiryEditor({
  course,
  sections,
  packages,
  bounds,
  messages,
  apiBaseUrl,
  onSaved,
}: Props) {
  const copy = messages.accessExpiry;
  const labels = messages.contentCodes.targetLabels;
  const [selected, setSelected] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'pending' | 'failed' | 'saved' | 'invalid'
  >('idle');
  const pending = status === 'pending';
  const targets = [
    ...sections.flatMap((section) =>
      section.lectures
        .filter((l) => !l.isFree)
        .map((l) => ({
          targetType: 'LECTURE' as const,
          id: l.id,
          label: labels.LECTURE + ' · ' + section.title + ' · ' + l.title,
          offset: l.accessEndOffsetDays,
        })),
    ),
    ...packages.map((pkg) => ({
      targetType: 'PACKAGE' as const,
      id: pkg.id,
      label: labels.PACKAGE + ' · ' + pkg.name,
      offset: pkg.accessEndOffsetDays,
    })),
  ];
  const target = targets.find((t) => t.id === selected) ?? targets[0];
  if (!target) return null;
  const { targetType, id: targetId } = target;
  const end = (days = 0) => accessEndDate(course.academicYear, days);
  const minimum = [
    end(-bounds.maxEarlyExpiryDays),
    rechargeDateInCairo(new Date()),
  ].sort()[1];
  const maximum = end(bounds.maxLateExpiryDays);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const day = String(new FormData(event.currentTarget).get('accessEndsOn'));
    const body = {
      targetType,
      targetId,
      accessEndsOn: day === end() ? null : day,
    };
    setStatus('pending');
    try {
      const { data, response } = await buildBrowserApiClient({
        baseUrl: apiBaseUrl,
      }).PUT('/teacher/courses/{courseId}/access-expiry', {
        params: { path: { courseId: course.id } },
        body,
        ...buildJsonRequestInit(),
      });
      if (!data)
        return setStatus(response.status === 400 ? 'invalid' : 'failed');
      onSaved(body, data.accessEndOffsetDays);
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
      <p className="max-w-prose text-sm font-medium leading-loose text-muted">
        {copy.hint}
      </p>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <label className="min-w-0 text-sm font-bold">
          {copy.target}
          <select
            className="studio-field mt-2"
            value={target.id}
            disabled={pending}
            onChange={(e) => {
              setSelected(e.target.value);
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
        <div className="min-w-0">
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
              {copy.failed}
            </p>
          )}
          <p className="mt-2 text-xs text-muted">
            {copy.defaultDate} <bdi dir="ltr">{end()}</bdi>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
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
    </section>
  );
}
