import { useState } from 'react';
import {
  PHONE_REVIEW_ACTIONS,
  resolvePhoneConflictSchema,
  type PhoneConflict,
  type ResolvePhoneConflict,
  type StudentDeviceAccount,
} from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { resolvePhoneConflict } from '@/lib/api/admin-student-devices';

type BlockedClaimant = StudentDeviceAccount & {
  phone: string;
  phoneConflict: PhoneConflict;
};

export function hasPhoneConflict(
  student: StudentDeviceAccount,
): student is BlockedClaimant {
  return !!student.phone && !!student.phoneConflict;
}

type Props = {
  messages: AppMessages;
  apiBaseUrl?: string;
  claimant: BlockedClaimant;
  onBack: () => void;
  onRefresh: () => void;
};

export function AdminPhoneReview({
  messages,
  apiBaseUrl,
  claimant,
  onBack,
  onRefresh,
}: Props) {
  const { phone, phoneConflict: conflict } = claimant;
  const copy = messages.studentDevices;
  const [action, setAction] = useState<ResolvePhoneConflict['action']>();
  const [replacement, setReplacement] = useState('');
  const [decision, setDecision] = useState<ResolvePhoneConflict>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const parsed = resolvePhoneConflictSchema.safeParse({
    claimId: conflict.claimId,
    claimantId: claimant.id,
    holderId: conflict.holderId,
    phone,
    action,
    replacementPhone: action === 'RELEASE' ? undefined : replacement,
  });

  async function confirm() {
    if (!decision || saving) return;
    setSaving(true);
    const result = await resolvePhoneConflict(decision, apiBaseUrl);
    setSaving(false);
    if (result.ok) setSaved(true);
    else setError(result.status === 409 ? copy.phoneStale : copy.phoneFailed);
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="studio-title text-xl font-extrabold">
          {copy.reviewPhone}
        </h2>
        <bdi dir="ltr" className="font-bold tabular-nums">
          {phone}
        </bdi>
      </div>
      {saved || error ? (
        <>
          <p role={error ? 'alert' : 'status'}>{error || copy.decisionSaved}</p>
          <Button onClick={onRefresh}>{copy.back}</Button>
        </>
      ) : (
        <>
          <dl className="grid gap-4 rounded-xl bg-subtle p-4 [overflow-wrap:anywhere] sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted">{copy.claimant}</dt>
              <dd className="font-bold">
                <bdi>{claimant.name}</bdi>
              </dd>
              <dd>
                <bdi>{claimant.email ?? claimant.id}</bdi>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">{copy.holder}</dt>
              <dd className="font-bold">
                <bdi>{conflict.holderName}</bdi>
              </dd>
              <dd>
                <bdi>{conflict.holderEmail ?? conflict.holderId}</bdi>
              </dd>
            </div>
          </dl>
          {decision ? (
            <>
              <p className="font-bold">
                {copy[decision.action]}{' '}
                {decision.replacementPhone && (
                  <bdi dir="ltr">{decision.replacementPhone}</bdi>
                )}
              </p>
              {decision.action !== 'CORRECT_CLAIMANT' && (
                <p>{copy.releaseWarning}</p>
              )}
              <p>{copy.freshCode}</p>
              <div className="flex flex-wrap gap-3">
                <Button onClick={confirm} disabled={saving}>
                  {saving ? copy.savingDecision : copy.confirmDecision}
                </Button>
                <Button
                  variant="outline"
                  disabled={saving}
                  onClick={() => setDecision(undefined)}
                >
                  {copy.cancel}
                </Button>
              </div>
            </>
          ) : (
            <>
              <fieldset className="space-y-3">
                <legend className="font-bold">{copy.decision}</legend>
                {PHONE_REVIEW_ACTIONS.map((value) => (
                  <label
                    key={value}
                    className="flex cursor-pointer items-center gap-2"
                  >
                    <input
                      type="radio"
                      name="phone-action"
                      className="size-5 accent-primary"
                      checked={action === value}
                      onChange={() => {
                        setAction(value);
                        setReplacement('');
                      }}
                    />
                    {copy[value]}
                  </label>
                ))}
                {action && action !== 'RELEASE' && (
                  <label className="block max-w-sm text-sm font-bold">
                    {copy.replacement}
                    <input
                      className="studio-field mt-2"
                      type="tel"
                      dir="ltr"
                      autoComplete="off"
                      value={replacement}
                      onChange={(event) => setReplacement(event.target.value)}
                    />
                    {replacement && !parsed.success && (
                      <span role="alert" className="text-accent">
                        {parsed.error.issues[0]?.message}
                      </span>
                    )}
                  </label>
                )}
              </fieldset>
              <div className="flex flex-wrap gap-3">
                <Button
                  disabled={!parsed.success}
                  onClick={() => setDecision(parsed.data)}
                >
                  {copy.reviewDecision}
                </Button>
                <Button variant="outline" onClick={onBack}>
                  {copy.back}
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
