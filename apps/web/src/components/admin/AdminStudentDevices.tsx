import { useState } from 'react';
import {
  STUDENT_DEVICE_QUERY_MAX_LENGTH,
  type StudentDeviceAccount,
  type StudentDeviceSearchResult,
} from '@ma3afer/shared';
import { AdminPhoneReview } from './AdminPhoneReview';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import {
  resetStudentDevices,
  searchStudentDevices,
} from '@/lib/api/admin-student-devices';

type Props = { messages: AppMessages; apiBaseUrl?: string };

function Account({ student }: { student: StudentDeviceAccount }) {
  return (
    <span className="flex min-w-0 flex-col gap-1 text-start [overflow-wrap:anywhere]">
      {student.name && (
        <strong>
          <bdi>{student.name}</bdi>
        </strong>
      )}
      <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <bdi>{student.email ?? student.id}</bdi>
        {student.phone && <bdi dir="ltr">{student.phone}</bdi>}
      </span>
    </span>
  );
}

export function AdminStudentDevices({ messages, apiBaseUrl }: Props) {
  const copy = messages.studentDevices;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StudentDeviceSearchResult | null>(
    null,
  );
  const [studentId, setStudentId] = useState<string | null>(null);
  const [review, setReview] = useState<StudentDeviceAccount | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const student = results?.students.find((s) => s.id === studentId);

  async function search() {
    if (!query.trim() || searching) return;
    setSearching(true);
    setError('');
    setResults(null);
    const result = await searchStudentDevices(query.trim(), apiBaseUrl);
    setSearching(false);
    if (result.ok) {
      setResults(result.data);
      if (!result.data.students.some((account) => account.id === studentId))
        setStudentId(null);
    } else {
      setStudentId(null);
      setError(copy.failed);
    }
  }

  return (
    <section
      dir="rtl"
      className="space-y-5 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      {review?.phoneConflict && review.phone ? (
        <AdminPhoneReview
          messages={messages}
          apiBaseUrl={apiBaseUrl}
          claimant={review}
          phone={review.phone}
          conflict={review.phoneConflict}
          onBack={() => setReview(null)}
          onRefresh={() => {
            setReview(null);
            void search();
          }}
        />
      ) : student && results ? (
        <DeviceSelection
          student={student}
          messages={messages}
          apiBaseUrl={apiBaseUrl}
          onBack={() => setStudentId(null)}
          onSaved={(updated) =>
            setResults({
              ...results,
              students: results.students.map((s) =>
                s.id === updated.id ? updated : s,
              ),
            })
          }
          onRefresh={search}
        />
      ) : (
        <>
          <h2 className="studio-title text-xl font-extrabold">
            {copy.heading}
          </h2>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void search();
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <label className="min-w-0 flex-auto text-sm font-bold">
              {copy.query}
              <input
                type="search"
                dir="auto"
                autoComplete="off"
                required
                maxLength={STUDENT_DEVICE_QUERY_MAX_LENGTH}
                className="studio-field mt-2"
                value={query}
                disabled={searching}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setResults(null);
                  setError('');
                }}
              />
            </label>
            <Button type="submit" disabled={searching || !query.trim()}>
              {searching ? copy.searching : copy.search}
            </Button>
          </form>
          {error && (
            <p role="alert" className="font-bold text-accent">
              {error}
            </p>
          )}
          {results?.students.length === 0 && (
            <p role="status">{copy.noResults}</p>
          )}
          {results?.hasMore && <p role="status">{copy.refine}</p>}
          {results && (
            <ul className="divide-y divide-line">
              {results.students.map((account) => (
                <li
                  key={account.id}
                  className="flex flex-wrap items-center gap-2 py-2"
                >
                  <button
                    type="button"
                    onClick={() => setStudentId(account.id)}
                    className="flex min-w-0 flex-auto flex-wrap items-center justify-between gap-3 rounded-xl p-3 hover:bg-subtle focus-visible:outline-accent"
                  >
                    <Account student={account} />
                    {account.phone && (
                      <span className="text-sm text-muted">
                        {account.phoneVerified
                          ? messages.studentHome.phoneVerifiedBadge
                          : messages.studentHome.phoneUnverifiedBadge}
                      </span>
                    )}
                    <span className="text-sm font-bold text-accent">
                      {copy.select}
                    </span>
                  </button>
                  {account.phoneConflict && (
                    <Button size="sm" onClick={() => setReview(account)}>
                      {copy.reviewPhone}
                      <span className="sr-only">
                        {account.email ?? account.id}
                      </span>
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function DeviceSelection({
  student,
  messages,
  apiBaseUrl,
  onBack,
  onSaved,
  onRefresh,
}: Props & {
  student: StudentDeviceAccount;
  onBack: () => void;
  onSaved: (student: StudentDeviceAccount) => void;
  onRefresh: () => void;
}) {
  const copy = messages.studentDevices;
  const [error, setError] = useState('');
  const [ids, setIds] = useState<string[]>([]);
  const [step, setStep] = useState<'select' | 'review' | 'saving' | 'saved'>(
    'select',
  );
  const saving = step === 'saving';
  const reviewing = step === 'review' || saving;
  const devices = reviewing
    ? student.devices.filter((d) => ids.includes(d.id))
    : student.devices;

  async function confirm() {
    if (step !== 'review') return;
    setStep('saving');
    const result = await resetStudentDevices(
      {
        studentId: student.id,
        devices: devices.map(({ id, registrationVersion }) => ({
          id,
          registrationVersion,
        })),
      },
      apiBaseUrl,
    );
    if (!result.ok) {
      setError(result.status === 404 ? copy.stale : copy.resetFailed);
      setStep('select');
      return;
    }
    onSaved(result.data);
    setIds([]);
    setStep('saved');
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="studio-title text-xl font-extrabold" aria-live="polite">
          {reviewing ? copy.review : copy.devices}
        </h2>
        {!reviewing && (
          <Button variant="outline" size="sm" onClick={onBack}>
            {copy.back}
          </Button>
        )}
      </div>
      <Account student={student} />
      {step === 'saved' && (
        <p role="status" className="font-bold">
          {copy.saved}
        </p>
      )}
      {error ? (
        <>
          <p role="alert" className="font-bold text-accent">
            {error}
          </p>
          <Button onClick={onRefresh}>{copy.refresh}</Button>
        </>
      ) : !devices.length ? (
        <p>{copy.empty}</p>
      ) : (
        <>
          <ul className="divide-y divide-line border-y border-line">
            {devices.map((device) => {
              const details = (
                <span className="flex flex-1 flex-wrap items-center justify-between gap-x-5 gap-y-1">
                  <span className="inline-flex flex-wrap items-baseline gap-2 font-bold">
                    <bdi>{device.label}</bdi>
                    {student.devices.some(
                      (other) =>
                        other.id !== device.id && other.label === device.label,
                    ) && (
                      <bdi dir="ltr" className="text-sm text-muted">
                        #{device.id.slice(0, 8)}
                      </bdi>
                    )}
                  </span>
                  <span className="text-sm text-muted">
                    {copy.lastActive}{' '}
                    <time dateTime={device.lastActiveAt}>
                      {formatLocalizedTimestamp(device.lastActiveAt)}
                    </time>
                  </span>
                </span>
              );
              return (
                <li key={device.id}>
                  {reviewing ? (
                    <div className="py-4">{details}</div>
                  ) : (
                    <label className="flex cursor-pointer items-center gap-3 py-4 hover:bg-subtle">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-primary"
                        checked={ids.includes(device.id)}
                        onChange={(event) => {
                          setStep('select');
                          setIds(
                            event.target.checked
                              ? [...ids, device.id]
                              : ids.filter((id) => id !== device.id),
                          );
                        }}
                      />
                      {details}
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
          {reviewing ? (
            <>
              <p className="max-w-[65ch] leading-loose">{copy.warning}</p>
              <div className="flex flex-wrap gap-3">
                <Button disabled={saving} onClick={confirm}>
                  {saving ? copy.saving : copy.confirm}
                </Button>
                <Button
                  variant="outline"
                  disabled={saving}
                  onClick={() => setStep('select')}
                >
                  {copy.cancel}
                </Button>
              </div>
            </>
          ) : (
            <Button disabled={!ids.length} onClick={() => setStep('review')}>
              {copy.review}
            </Button>
          )}
        </>
      )}
    </>
  );
}
