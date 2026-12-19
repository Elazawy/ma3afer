'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  formatPiastersToEgpString,
  type LecturePurchase,
  type StudentProfile,
  type StudentWallet,
} from '@ma3afer/shared';
import { VerifiedPhoneAction } from '@/components/student/VerifiedPhoneAction';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { getGoogleSignInUrl } from '@/lib/api/auth';
import { getOrCreateBrowserDeviceId } from '@/lib/api/device-id';
import { fetchStudentHome } from '@/lib/api/onboarding';
import { fetchStudentWallet, purchaseLecture } from '@/lib/api/wallet';
import { EgpPrice } from './course-display';

type State =
  | 'idle'
  | 'loading'
  | 'paying'
  | 'onboarding_required'
  | 'forbidden'
  | { signIn: string }
  | { error: string; refresh?: boolean }
  | { profile: StudentProfile; wallet: StudentWallet };

export function LecturePurchasePanel({
  lectureId,
  pricePiasters,
  title,
  messages,
}: LecturePurchase & { title: string; messages: AppMessages }) {
  const [state, setState] = useState<State>('idle');
  const copy = messages.publicCourse.purchase;
  const walletCopy = messages.studentHome.wallet;
  const cancel = messages.studentHome.phoneVerification.cancel;

  async function review() {
    setState('loading');
    const home = await fetchStudentHome();
    if (home.state === 'unauthenticated') {
      setState({
        signIn: getGoogleSignInUrl({
          returnTo: window.location.pathname,
          deviceId: getOrCreateBrowserDeviceId(),
        }),
      });
      return;
    }
    if (home.state !== 'ok') {
      setState(
        home.state === 'error' ? { error: walletCopy.loadError } : home.state,
      );
      return;
    }
    try {
      const wallet = await fetchStudentWallet();
      setState({ profile: home.data.profile, wallet });
    } catch {
      setState({ error: walletCopy.loadError });
    }
  }

  async function pay(profile: StudentProfile) {
    setState('paying');
    const result = await purchaseLecture({ lectureId, pricePiasters });
    if (result.ok) {
      setState({ profile, wallet: result.data });
      return;
    }
    const errors: Record<string, string> = {
      INSUFFICIENT_BALANCE: copy.insufficient,
      PRICE_CHANGED: copy.changed,
      LECTURE_UNAVAILABLE: copy.unavailable,
      VERIFIED_PHONE_REQUIRED: walletCopy.verificationRequired,
    };
    setState({
      error: errors[result.code ?? ''] ?? copy.error,
      refresh:
        result.code === 'PRICE_CHANGED' ||
        result.code === 'LECTURE_UNAVAILABLE',
    });
  }

  function content() {
    if (state === 'loading' || state === 'paying')
      return (
        <p role="status">
          {state === 'loading' ? walletCopy.loading : copy.paying}
        </p>
      );
    if (state === 'idle')
      return (
        <Button
          size="sm"
          onClick={() => void review()}
          aria-label={copy.buy + ' ' + title}
        >
          {copy.buy}
        </Button>
      );
    if (state === 'onboarding_required')
      return (
        <Link href="/onboarding" className="underline">
          {copy.onboard}
        </Link>
      );
    if (state === 'forbidden') return <p role="alert">{copy.studentOnly}</p>;
    if ('signIn' in state)
      return (
        <a href={state.signIn} className="underline">
          {copy.signIn}
        </a>
      );
    if ('error' in state)
      return (
        <>
          <p role="alert" className="text-accent">
            {state.error}
          </p>
          {state.refresh ? (
            <Button size="sm" onClick={() => window.location.reload()}>
              {copy.refresh}
            </Button>
          ) : (
            <Button size="sm" onClick={() => void review()}>
              {messages.workspace.retryCta}
            </Button>
          )}
        </>
      );
    const { profile, wallet } = state;
    const receipt = wallet.activity.find(
      (entry) => entry.purchase?.lectureId === lectureId,
    );
    return (
      <>
        {receipt && (
          <div role="status" className="space-y-1">
            <p className="font-extrabold">{copy.access}</p>
            <p>
              <strong>{copy.receipt}</strong> ·{' '}
              <EgpPrice
                piasters={-receipt.amountPiasters}
                unit={walletCopy.currency}
              />{' '}
              ·{' '}
              <time dateTime={receipt.postedAt}>
                {formatLocalizedTimestamp(receipt.postedAt)}
              </time>
            </p>
            <p className="text-xs text-muted">
              {walletCopy.transactionId}{' '}
              <bdi dir="ltr" className="wrap-anywhere">
                {receipt.transactionId}
              </bdi>
            </p>
          </div>
        )}
        <p>
          {walletCopy.balance}{' '}
          <strong>
            <EgpPrice
              piasters={wallet.balancePiasters}
              unit={walletCopy.currency}
            />
          </strong>
        </p>
        {!receipt && (
          <div className="flex flex-wrap items-center gap-2">
            <VerifiedPhoneAction
              profile={profile}
              messages={messages}
              onContinue={() => void pay(profile)}
            >
              {copy.confirm +
                ' · ' +
                formatPiastersToEgpString(pricePiasters) +
                ' ' +
                walletCopy.currency}
            </VerifiedPhoneAction>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setState('idle')}
            >
              {cancel}
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <div dir="rtl" className="mt-3 space-y-2 text-sm font-semibold">
      {content()}
      {typeof state === 'object' && !('signIn' in state) && (
        <Link
          href="/student"
          className="inline-block underline underline-offset-4"
        >
          {walletCopy.heading}
        </Link>
      )}
    </div>
  );
}
