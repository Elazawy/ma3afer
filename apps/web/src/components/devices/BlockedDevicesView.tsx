'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DeviceLimitBlockedResponse } from '@ma3afer/shared';
import { Laptop, ShieldAlert, Trash2 } from 'lucide-react';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Button, buttonVariants } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { getGoogleSignInUrl } from '@/lib/api/auth';
import { getOrCreateBrowserDeviceId } from '@/lib/api/device-id';
import {
  fetchDeviceLimitStatus,
  selfRemoveBlockedDevice,
} from '@/lib/api/devices';
import { cn } from '@/lib/utils';

interface BlockedDevicesViewProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type ViewState =
  | { kind: 'loading' }
  | { kind: 'expired' }
  | { kind: 'error' }
  | { kind: 'ready'; data: DeviceLimitBlockedResponse };

export function BlockedDevicesView({
  messages,
  apiBaseUrl,
}: BlockedDevicesViewProps): React.JSX.Element {
  const [state, setState] = useState<ViewState>({ kind: 'loading' });
  const [deviceId, setDeviceId] = useState<string | undefined>(undefined);
  const [confirmDeviceId, setConfirmDeviceId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [slotFreed, setSlotFreed] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const resolveStatus = useCallback(async (): Promise<{
    nextState: ViewState;
    deviceId: string;
    canSignInNow: boolean;
  }> => {
    const resolvedDeviceId = getOrCreateBrowserDeviceId();
    const result = await fetchDeviceLimitStatus({ baseUrl: apiBaseUrl });
    if (result.state === 'ok') {
      return {
        nextState: { kind: 'ready', data: result.data },
        deviceId: resolvedDeviceId,
        canSignInNow: result.data.canSignInNow,
      };
    }
    if (result.state === 'challenge_required') {
      return {
        nextState: { kind: 'expired' },
        deviceId: resolvedDeviceId,
        canSignInNow: false,
      };
    }
    return {
      nextState: { kind: 'error' },
      deviceId: resolvedDeviceId,
      canSignInNow: false,
    };
  }, [apiBaseUrl]);

  const reloadStatus = useCallback(async () => {
    setState({ kind: 'loading' });
    const next = await resolveStatus();
    setDeviceId(next.deviceId);
    if (next.canSignInNow) {
      setSlotFreed(true);
    }
    setState(next.nextState);
  }, [resolveStatus]);

  useEffect(() => {
    let active = true;
    void resolveStatus().then((next) => {
      if (!active) {
        return;
      }
      setDeviceId(next.deviceId);
      if (next.canSignInNow) {
        setSlotFreed(true);
      }
      setState(next.nextState);
    });
    return () => {
      active = false;
    };
  }, [resolveStatus]);

  const handleConfirmRemove = async (targetId: string) => {
    setRemovingId(targetId);
    setActionError(null);
    try {
      const result = await selfRemoveBlockedDevice(targetId, {
        baseUrl: apiBaseUrl,
      });

      if (result.ok) {
        setConfirmDeviceId(null);
        setSlotFreed(true);
        await reloadStatus();
        return;
      }

      if (result.reason === 'unauthenticated') {
        setState({ kind: 'expired' });
        return;
      }

      setActionError(result.message ?? messages.deviceBlocked.loadError);
      setConfirmDeviceId(null);
      if (result.reason === 'cooldown') {
        await reloadStatus();
      }
    } finally {
      setRemovingId(null);
    }
  };

  const copy = messages.deviceBlocked;
  const signInHref = getGoogleSignInUrl({
    baseUrl: apiBaseUrl,
    returnTo: '/student',
    deviceId,
  });

  return (
    <WorkspaceFrame
      messages={messages}
      title={copy.pageTitle}
      subtitle={copy.description}
      badgeLabel={copy.badge}
      badgeVariant="alert"
    >
      {state.kind === 'loading' ? (
        <div
          role="status"
          aria-busy="true"
          className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6 font-body text-base font-bold"
        >
          {copy.loadingMessage}
        </div>
      ) : null}

      {state.kind === 'expired' ? (
        <section className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6">
          <h2 className="text-xl font-black">{copy.expiredTitle}</h2>
          <p className="font-body text-sm font-bold leading-relaxed">
            {copy.expiredDescription}
          </p>
          <a
            href={signInHref}
            className={cn(
              buttonVariants({ variant: 'default', size: 'default' }),
            )}
          >
            {copy.restartSignInCta}
          </a>
        </section>
      ) : null}

      {state.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-6 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-base font-bold">
            {copy.loadError}
          </p>
          <Button variant="inverted" onClick={() => void reloadStatus()}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="space-y-6">
          {slotFreed || state.data.canSignInNow ? (
            <section
              role="status"
              className="flare-surface space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] p-6"
            >
              <h2 className="text-xl font-black">{copy.slotFreedTitle}</h2>
              <p className="font-body text-sm font-bold leading-relaxed">
                {copy.slotFreedDescription}
              </p>
              <a
                href={signInHref}
                className={cn(
                  buttonVariants({ variant: 'inverted', size: 'lg' }),
                )}
              >
                {copy.signInNowCta}
              </a>
            </section>
          ) : (
            <section className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-5">
              <h2 className="text-xl font-black">{copy.headline}</h2>
            </section>
          )}

          {actionError ? (
            <p
              role="alert"
              className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-4 py-3 font-body text-sm font-bold text-[var(--color-cyan-display)]"
            >
              {actionError}
            </p>
          ) : null}

          {!state.data.canSelfRemove &&
          !slotFreed &&
          !state.data.canSignInNow ? (
            <section
              role="status"
              className="space-y-2 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-5 text-[var(--color-cyan-display)]"
            >
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h3 className="text-base font-black">{copy.cooldownTitle}</h3>
              </div>
              <p className="font-body text-sm font-bold leading-relaxed">
                {copy.cooldownSupportBody}
              </p>
              {state.data.nextSelfRemovalAvailableAt ? (
                <p className="text-xs font-extrabold">
                  {copy.nextAvailableLabel}:{' '}
                  <bdi dir="ltr" className="tabular-telemetry font-mono">
                    {formatLocalizedTimestamp(
                      state.data.nextSelfRemovalAvailableAt,
                    ) ?? state.data.nextSelfRemovalAvailableAt}
                  </bdi>
                </p>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="blocked-active-devices-heading">
            <h3
              id="blocked-active-devices-heading"
              className="mb-3 text-lg font-black"
            >
              {'// '}
              {copy.activeDevicesHeading}
            </h3>

            <div className="divide-y-2 divide-[var(--color-border)] border-2 border-[var(--color-border)] bg-[var(--color-canvas)]">
              {state.data.activeDevices.map((device) => {
                const isConfirming = confirmDeviceId === device.id;
                const isRemoving = removingId === device.id;

                return (
                  <article
                    key={device.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Laptop
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <h4 dir="auto" className="text-base font-black">
                          {device.label}
                        </h4>
                      </div>
                      <p className="font-body text-xs font-bold">
                        {copy.lastActiveLabel}:{' '}
                        <bdi
                          dir="ltr"
                          className="tabular-telemetry font-mono font-bold"
                        >
                          {formatLocalizedTimestamp(device.lastActiveAt) ??
                            device.lastActiveAt}
                        </bdi>
                      </p>
                    </div>

                    {state.data.canSelfRemove && !slotFreed ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {isConfirming ? (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="inverted"
                              disabled={isRemoving}
                              onClick={() =>
                                void handleConfirmRemove(device.id)
                              }
                            >
                              {isRemoving
                                ? copy.removingLabel
                                : copy.confirmRemoveAction}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isRemoving}
                              onClick={() => setConfirmDeviceId(null)}
                            >
                              {copy.cancelRemoveAction}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="default"
                            disabled={isRemoving}
                            onClick={() => setConfirmDeviceId(device.id)}
                          >
                            <Trash2
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{copy.removeDeviceCta}</span>
                          </Button>
                        )}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}
    </WorkspaceFrame>
  );
}
