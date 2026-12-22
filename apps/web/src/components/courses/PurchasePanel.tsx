'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  formatPiastersToEgpString,
  type StudentProfile,
  type StudentWallet,
} from '@ma3afer/shared';
import { useAccessRefresh } from '@/components/student/use-access-refresh';
import { AccessDeadline } from '@/components/student/AccessDeadline';
import { VerifiedPhoneAction } from '@/components/student/VerifiedPhoneAction';
import { Button } from '@/components/ui/button';
import {
  formatLocalizedDate,
  formatLocalizedTimestamp,
  type AppMessages,
} from '@/i18n';
import { getGoogleSignInUrl } from '@/lib/api/auth';
import { getOrCreateBrowserDeviceId } from '@/lib/api/device-id';
import { fetchStudentHome } from '@/lib/api/onboarding';
import {
  currentAccess,
  fetchStudentWallet,
  nextAccessExpiry,
  purchaseLecture,
  purchasePackage,
} from '@/lib/api/wallet';
import { EgpPrice } from './course-display';

type Review = {
  profile: StudentProfile;
  expectedUserId: string;
  wallet: StudentWallet;
};
type PurchaseError = { error: string; refresh?: boolean };
type Member = { id: string; title: string; isFree: boolean };

type State =
  | 'idle'
  | 'loading'
  | 'paying'
  | 'onboarding_required'
  | 'forbidden'
  | { signIn: string }
  | PurchaseError
  | Review;

type ActivePurchase = { key: string; state: State };

const PurchaseContext = createContext<{
  active: ActivePurchase | null;
  select: (purchase: ActivePurchase) => void;
} | null>(null);

// The outline has a single confirmation and current balance, even when
// switching between Lectures and Packages. Never load a Wallet just to watch a preview.
export function CoursePurchases({ children }: { children: ReactNode }) {
  const [active, select] = useState<ActivePurchase | null>(null);
  return (
    <PurchaseContext.Provider value={{ active, select }}>
      {children}
    </PurchaseContext.Provider>
  );
}

function LectureList({
  lectures,
  label,
}: {
  lectures: Member[];
  label?: string;
}) {
  if (!lectures.length) return null;
  return (
    <div>
      {label && <p className="font-extrabold">{label}</p>}
      <ul aria-label={label} className="mt-2 list-disc space-y-2 ps-5">
        {lectures.map(({ id, title }) => (
          <li key={id}>
            <a
              className="wrap-anywhere underline underline-offset-4 hover:text-accent"
              href={`#lecture-${id}`}
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PurchasePanel({
  id,
  lectures,
  pricePiasters,
  accessEndsOn,
  title,
  messages,
}: {
  id: string;
  lectures?: Member[];
  pricePiasters: number;
  accessEndsOn: string;
  title: string;
  messages: AppMessages;
}) {
  const context = useContext(PurchaseContext);
  if (!context) throw new Error('Missing CoursePurchases');
  const { active, select } = context;
  const lectureIds = lectures?.map(({ id }) => id);
  const key = [id, pricePiasters, accessEndsOn, ...(lectureIds ?? [])].join(
    '/',
  );
  const state = active?.key === key ? active.state : 'idle';
  const setState = (state: State) => select({ key, state });
  const copy = messages.publicCourse.purchase;
  const walletCopy = messages.studentHome.wallet;
  const buy = lectures ? copy.buyPackage : copy.buy;
  const wallet =
    typeof state === 'object' && 'wallet' in state ? state.wallet : undefined;
  const receipt = wallet?.activity.find(
    ({ purchase }) =>
      (lectures ? purchase?.packageId : purchase?.lectureId) === id,
  );
  const target = lectures ? { packageId: id } : { lectureId: id };
  const accessible = wallet && currentAccess(wallet, target);
  useAccessRefresh(wallet && nextAccessExpiry(wallet), () => void review());
  const canBuy = !receipt && !accessible;
  const covered = new Set(wallet?.access?.lectureIds);
  const overlap = lectures?.filter(({ id }) => covered.has(id)) ?? [];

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
      setState({
        profile: home.data.profile,
        expectedUserId: home.data.user.id,
        wallet,
      });
    } catch {
      setState({ error: walletCopy.loadError });
    }
  }

  async function pay({ profile, expectedUserId }: Review) {
    setState('paying');
    const result = lectureIds
      ? await purchasePackage({
          packageId: id,
          accessEndsOn,
          lectureIds,
          pricePiasters,
          expectedUserId,
          overlapLectureIds: overlap.map(({ id }) => id),
        })
      : await purchaseLecture({
          lectureId: id,
          accessEndsOn,
          pricePiasters,
          expectedUserId,
        });
    if (result.ok) {
      setState({ profile, expectedUserId, wallet: result.data });
      return;
    }
    const errors: Record<string, PurchaseError> = {
      INSUFFICIENT_BALANCE: { error: copy.insufficient },
      ENTITLEMENT_INACTIVE: { error: copy.inactive, refresh: true },
      PACKAGE_CHANGED: { error: copy.packageChanged, refresh: true },
      PACKAGE_UNAVAILABLE: { error: copy.packageUnavailable, refresh: true },
      ACCESS_TERMS_CHANGED: {
        error: messages.accessExpiry.changed,
        refresh: true,
      },
      PRICE_CHANGED: { error: copy.changed, refresh: true },
      ACCOUNT_CHANGED: { error: copy.accountChanged, refresh: true },
      LECTURE_UNAVAILABLE: { error: copy.unavailable, refresh: true },
      VERIFIED_PHONE_REQUIRED: { error: walletCopy.verificationRequired },
    };
    setState(errors[result.code ?? ''] ?? { error: copy.error });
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
          disabled={active?.state === 'paying' || active?.state === 'loading'}
          onClick={() => void review()}
          aria-label={buy + ' ' + title}
        >
          {buy}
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
    return (
      <>
        {accessible && (
          <p role="status" className="font-extrabold">
            {lectures ? copy.packageAccess : copy.access}
          </p>
        )}
        {accessible && (
          <AccessDeadline
            expiresAt={accessible.expiresAt}
            messages={messages}
          />
        )}
        {receipt && (
          <div role="status" className="space-y-1">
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
            {receipt.purchase?.status === 'REFUNDED' && (
              <p className="font-bold">{messages.refunds.refunded}</p>
            )}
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
        {canBuy && (
          <div className="flex flex-wrap items-center gap-2">
            <VerifiedPhoneAction
              profile={profile}
              messages={messages}
              onContinue={() => void pay(state)}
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
              {lectures ? copy.cancel : copy.close}
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <div dir="rtl" className="mt-3 space-y-2 text-sm font-semibold">
      {lectures &&
        (wallet && canBuy ? (
          <>
            <LectureList
              lectures={lectures.filter(
                ({ id, isFree }) => !isFree && !covered.has(id),
              )}
              label={copy.added}
            />
            <LectureList lectures={overlap} label={copy.overlap} />
            <LectureList
              lectures={lectures.filter(
                ({ id, isFree }) => isFree && !covered.has(id),
              )}
              label={messages.publicCourse.freePreviewBadge}
            />
            <p className="rounded-lg border border-line bg-canvas p-3 text-base leading-relaxed">
              {copy.fullPrice}
            </p>
          </>
        ) : (
          <LectureList lectures={lectures} />
        ))}
      {!accessible && !receipt && (
        <p className="text-muted">
          {messages.accessExpiry.newPurchase}{' '}
          <time dateTime={accessEndsOn} className="font-bold text-ink">
            {formatLocalizedDate(accessEndsOn)}
          </time>
        </p>
      )}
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
