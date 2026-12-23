'use client';

import { useRef, useState, type ReactNode } from 'react';
import {
  PHONE_CODE_LENGTH,
  toAsciiDigits,
  type StudentProfile,
} from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import {
  confirmPhoneVerification,
  requestPhoneVerification,
} from '@/lib/api/phone-verification';

interface Props {
  messages: AppMessages;
  apiBaseUrl?: string;
  profile: Pick<StudentProfile, 'id' | 'phone' | 'phoneVerified'>;
  onContinue: () => void;
  onPhoneVerified?: (phone: string) => void;
  children: string;
  fields?: ReactNode;
  disabled?: boolean;
}

export function VerifiedPhoneAction(props: Props) {
  // Changing accounts or phone numbers must discard any pending callback.
  return (
    <PhoneAction
      key={`${props.profile.id}:${props.profile.phone}`}
      {...props}
    />
  );
}

function PhoneAction({
  messages,
  apiBaseUrl,
  profile,
  onContinue,
  onPhoneVerified,
  children,
  fields,
  disabled,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [resume, setResume] = useState<(() => void) | null>(null);
  const [verified, setVerified] = useState(false);
  const [challengedPhone, setChallengedPhone] = useState(profile.phone);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const copy = messages.studentHome.phoneVerification;

  function close() {
    setResume(null);
    setBusy(false);
    setSent(false);
    setError('');
    setCode('');
  }

  async function submit(confirm: boolean) {
    const form = formRef.current;
    if (busy || !resume || !form) return;
    setBusy(true);
    setError('');
    const result = confirm
      ? await confirmPhoneVerification(code, apiBaseUrl)
      : await requestPhoneVerification(apiBaseUrl);
    if (formRef.current !== form) return;
    setBusy(false);
    setCode('');
    if (!result.ok) {
      if (result.status === 429) {
        setSent(true);
        setError(copy.cooldown);
      } else if (result.code === 'PHONE_ALREADY_CLAIMED') {
        setError(copy.claimed);
      } else {
        if (!confirm) setSent(false);
        setError(result.status === 400 ? copy.invalid : copy.error);
      }
      return;
    }
    if (
      result.data.profileId !== profile.id ||
      (result.data.phoneVerified && result.data.phone !== challengedPhone)
    ) {
      setError(copy.error);
      return;
    }
    if (result.data.phoneVerified) {
      setVerified(true);
      onPhoneVerified?.(result.data.phone);
      close();
      resume();
    } else {
      // Support may have corrected this profile while the action was open.
      setChallengedPhone(result.data.phone);
      setSent(true);
    }
  }

  if (!resume) {
    function start() {
      if (disabled) return;
      if (profile.phoneVerified || verified) onContinue();
      else setResume(() => onContinue);
    }
    if (!fields) {
      return (
        <Button variant="outline" disabled={disabled} onClick={start}>
          {children}
        </Button>
      );
    }
    return (
      <form
        key="action"
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          start();
        }}
      >
        {fields}
        <Button className="grow" type="submit" disabled={disabled}>
          {children}
        </Button>
      </form>
    );
  }

  return (
    <form
      key="verification"
      ref={formRef}
      dir="rtl"
      aria-label={copy.title}
      aria-busy={busy}
      className="space-y-3 rounded-2xl bg-subtle p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(sent);
      }}
    >
      <h3 className="font-extrabold">{copy.title}</h3>
      <p role="status" className="text-sm leading-6">
        {sent ? copy.sent : copy.intro}{' '}
        <bdi dir="ltr" className="font-bold tabular-nums">
          {challengedPhone}
        </bdi>
      </p>
      {sent && (
        <label className="block text-sm font-bold">
          {copy.label}
          <input
            className="studio-field mt-1.5 text-center tabular-nums text-lg tracking-widest"
            dir="ltr"
            autoFocus
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]+"
            minLength={PHONE_CODE_LENGTH}
            required
            maxLength={PHONE_CODE_LENGTH}
            value={code}
            disabled={busy}
            onChange={(event) => setCode(toAsciiDigits(event.target.value))}
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm font-bold text-accent">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button className="w-full" type="submit" disabled={busy}>
          {sent ? copy.confirm : copy.send}
        </Button>
        {sent && (
          <Button
            className="grow"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void submit(false)}
          >
            {copy.resend}
          </Button>
        )}
        <Button className="grow" size="sm" variant="outline" onClick={close}>
          {copy.cancel}
        </Button>
      </div>
    </form>
  );
}
