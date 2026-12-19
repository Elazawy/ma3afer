'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Ticket } from 'lucide-react';
import {
  MAX_CONTENT_CODE_LENGTH,
  type ContentCodeRedemption,
} from '@ma3afer/shared';
import { redeemContentCode } from '@/lib/api/student-content-codes';
import { AccessDeadline } from './AccessDeadline';
import type { WalletProps } from './StudentWalletPanel';
import { VerifiedPhoneAction } from './VerifiedPhoneAction';

export function StudentContentCodes({
  messages,
  apiBaseUrl,
  profile,
  expectedUserId,
  onPhoneVerified,
}: WalletProps & { expectedUserId: string }) {
  const copy = messages.studentHome.contentCode;
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<
    'idle' | 'pending' | { error: string } | ContentCodeRedemption
  >('idle');
  const busy = status === 'pending';

  async function redeem() {
    if (!profile.phoneVerified) onPhoneVerified?.();
    setStatus('pending');
    const result = await redeemContentCode(code, expectedUserId, apiBaseUrl);
    if (result.ok) {
      setCode('');
      setStatus(result.data);
    } else {
      const errors: Record<string, string> = {
        ACCOUNT_CHANGED: copy.accountChanged,
        INVALID_CONTENT_CODE: copy.invalid,
        CONTENT_CODE_REDEEMED: copy.used,
        CONTENT_CODE_EXPIRED: copy.expired,
        CONTENT_CODE_REVOKED: copy.revoked,
        EXISTING_ENTITLEMENT: copy.existing,
        CONTENT_UNAVAILABLE: copy.unavailable,
        VERIFIED_PHONE_REQUIRED:
          messages.studentHome.wallet.verificationRequired,
      };
      setStatus({ error: errors[result.code ?? ''] ?? copy.error });
    }
  }

  return (
    <section
      dir="rtl"
      aria-labelledby="content-code-heading"
      className="space-y-3 rounded-2xl border border-line bg-canvas p-4 sm:p-5"
    >
      <h2
        id="content-code-heading"
        className="studio-title text-lg font-extrabold"
      >
        <span className="flex items-center gap-2">
          <Ticket aria-hidden="true" className="size-5" />
          {copy.heading}
        </span>
      </h2>
      <p className="text-base leading-6 text-muted">{copy.hint}</p>
      <VerifiedPhoneAction
        messages={messages}
        profile={profile}
        apiBaseUrl={apiBaseUrl}
        disabled={busy || !code.trim()}
        onContinue={() => void redeem()}
        fields={
          <label className="min-w-0 flex-[2_1_16rem] text-sm font-bold">
            {copy.label}
            <input
              className="studio-field mt-1.5 uppercase"
              dir="ltr"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              maxLength={MAX_CONTENT_CODE_LENGTH}
              value={code}
              disabled={busy}
              onChange={(event) => {
                setCode(event.target.value);
                setStatus('idle');
              }}
            />
          </label>
        }
      >
        {busy ? copy.pending : copy.submit}
      </VerifiedPhoneAction>
      {typeof status === 'object' &&
        ('error' in status ? (
          <p role="alert" className="text-sm font-bold text-accent">
            {status.error}
          </p>
        ) : (
          <div
            role="status"
            dir="rtl"
            className="space-y-2 rounded-xl bg-subtle p-3 text-sm font-bold wrap-anywhere"
          >
            <p>
              {status.targetType === 'LECTURE' ? copy.lecture : copy.package} «
              <bdi>{status.title}</bdi>»
            </p>
            <AccessDeadline expiresAt={status.expiresAt} messages={messages} />
            <Link
              className="inline-block text-accent underline underline-offset-4"
              href={`/courses/${status.courseId}#${status.targetType.toLowerCase()}-${status.targetId}`}
            >
              {copy.open}
            </Link>
          </div>
        ))}
    </section>
  );
}
