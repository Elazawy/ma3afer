'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CurrentUser, DeviceListResponse } from '@ma3afer/shared';
import { Laptop, ShieldAlert, Trash2 } from 'lucide-react';
import { useWorkspaceSignOut } from '@/components/shell/useWorkspaceSignOut';
import { WorkspaceFrame } from '@/components/shell/WorkspaceFrame';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatLocalizedTimestamp, type AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import {
  fetchRegisteredDevices,
  removeRegisteredDevice,
} from '@/lib/api/devices';

interface DevicesSettingsViewProps {
  messages: AppMessages;
  apiBaseUrl?: string;
}

type ViewState =
  | { kind: 'loading' }
  | { kind: 'redirect'; to: string }
  | { kind: 'error' }
  | { kind: 'ready'; user: CurrentUser; data: DeviceListResponse };

export function DevicesSettingsView({
  messages,
  apiBaseUrl,
}: DevicesSettingsViewProps): React.JSX.Element {
  const router = useRouter();
  const { signingOut, handleSignOut } = useWorkspaceSignOut(apiBaseUrl);
  const [state, setState] = useState<ViewState>({ kind: 'loading' });
  const [confirmDeviceId, setConfirmDeviceId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [removedBanner, setRemovedBanner] = useState(false);

  const resolveDevicesState = useCallback(async (): Promise<ViewState> => {
    const [session, devicesRes] = await Promise.all([
      fetchCurrentSession({ baseUrl: apiBaseUrl }),
      fetchRegisteredDevices({ baseUrl: apiBaseUrl }),
    ]);

    if (
      session.state === 'unauthenticated' ||
      devicesRes.state === 'unauthenticated'
    ) {
      return { kind: 'redirect', to: '/' };
    }

    if (devicesRes.state === 'onboarding_required') {
      return { kind: 'redirect', to: '/onboarding' };
    }

    if (session.state !== 'authenticated' || devicesRes.state !== 'ok') {
      return { kind: 'error' };
    }

    return {
      kind: 'ready',
      user: session.user,
      data: devicesRes.data,
    };
  }, [apiBaseUrl]);

  const reloadDevices = useCallback(async () => {
    setState({ kind: 'loading' });
    setState(await resolveDevicesState());
  }, [resolveDevicesState]);

  useEffect(() => {
    let active = true;
    void resolveDevicesState().then((next) => {
      if (active) {
        setState(next);
      }
    });
    return () => {
      active = false;
    };
  }, [resolveDevicesState]);

  useEffect(() => {
    if (state.kind === 'redirect') {
      router.replace(state.to);
    }
  }, [router, state]);

  const handleConfirmRemove = async (deviceId: string) => {
    setRemovingId(deviceId);
    setActionError(null);
    setRemovedBanner(false);
    try {
      const result = await removeRegisteredDevice(deviceId, {
        baseUrl: apiBaseUrl,
      });

      if (result.ok) {
        setConfirmDeviceId(null);
        if (result.data.removedCurrentDevice) {
          router.replace('/');
          return;
        }
        setRemovedBanner(true);
        await reloadDevices();
        return;
      }

      if (result.reason === 'unauthenticated') {
        router.replace('/');
        return;
      }

      setActionError(result.message ?? messages.devicesSettings.removeError);
      setConfirmDeviceId(null);
      if (result.reason === 'cooldown') {
        await reloadDevices();
      }
    } finally {
      setRemovingId(null);
    }
  };

  const copy = messages.devicesSettings;

  return (
    <WorkspaceFrame
      messages={messages}
      title={copy.pageTitle}
      subtitle={copy.pageSubtitle}
      user={state.kind === 'ready' ? state.user : null}
      onSignOut={state.kind === 'ready' ? handleSignOut : undefined}
      signingOut={signingOut}
    >
      {state.kind === 'loading' || state.kind === 'redirect' ? (
        <div
          role="status"
          aria-busy="true"
          className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6 font-body text-base font-bold"
        >
          {copy.loadingMessage}
        </div>
      ) : null}

      {state.kind === 'error' ? (
        <div className="space-y-4 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-6 text-[var(--color-cyan-display)]">
          <p role="alert" className="font-body text-base font-bold">
            {copy.loadError}
          </p>
          <Button variant="inverted" onClick={() => void reloadDevices()}>
            {messages.workspace.retryCta}
          </Button>
        </div>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="space-y-6">
          {state.data.exempt ? (
            <div className="border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-5 py-4 font-body text-sm font-bold text-[var(--color-on-flare)]">
              {copy.exemptBanner}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--color-border)] bg-[var(--color-canvas)] px-5 py-4">
              <span className="text-sm font-black">{copy.slotUsageLabel}</span>
              <span
                dir="ltr"
                className="tabular-telemetry border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-3 py-1 font-mono text-base font-black text-[var(--color-on-flare)]"
              >
                {state.data.devices.length} / {state.data.maxDevices}
              </span>
            </div>
          )}

          {removedBanner ? (
            <p
              role="status"
              className="border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] px-4 py-3 font-body text-sm font-bold text-[var(--color-on-flare)]"
            >
              {copy.removedSuccessMessage}
            </p>
          ) : null}

          {actionError ? (
            <p
              role="alert"
              className="border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-4 py-3 font-body text-sm font-bold text-[var(--color-cyan-display)]"
            >
              {actionError}
            </p>
          ) : null}

          {!state.data.exempt && !state.data.canSelfRemove ? (
            <section
              role="status"
              className="space-y-2 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] p-5 text-[var(--color-cyan-display)]"
            >
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
                <h2 className="text-base font-black">
                  {copy.cooldownActiveTitle}
                </h2>
              </div>
              <p className="font-body text-sm font-bold leading-relaxed">
                {copy.cooldownActiveBody}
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

          {state.data.devices.length === 0 ? (
            <p className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)] p-6 font-body text-sm font-bold">
              {copy.emptyMessage}
            </p>
          ) : (
            <div className="divide-y-2 divide-[var(--color-border)] border-2 border-[var(--color-border)] bg-[var(--color-canvas)]">
              {state.data.devices.map((device) => {
                const isConfirming = confirmDeviceId === device.id;
                const isRemoving = removingId === device.id;
                const removalDisabled =
                  (!state.data.exempt && !state.data.canSelfRemove) ||
                  isRemoving;

                return (
                  <article
                    key={device.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Laptop
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <h3 dir="auto" className="text-base font-black">
                          {device.label}
                        </h3>
                        {device.isCurrent ? (
                          <Badge variant="flare">
                            {copy.currentDeviceBadge}
                          </Badge>
                        ) : null}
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
                      <p className="font-body text-xs font-bold">
                        {copy.createdAtLabel}:{' '}
                        <bdi
                          dir="ltr"
                          className="tabular-telemetry font-mono font-bold"
                        >
                          {formatLocalizedTimestamp(device.createdAt) ??
                            device.createdAt}
                        </bdi>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isConfirming ? (
                        <div className="flare-surface space-y-2 border-2 border-[var(--color-border)] bg-[var(--color-flare-action)] p-3">
                          <p className="text-xs font-extrabold">
                            {copy.confirmRemoveTitle}
                          </p>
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
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={removalDisabled}
                          onClick={() => setConfirmDeviceId(device.id)}
                        >
                          <Trash2
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{copy.removeButton}</span>
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </WorkspaceFrame>
  );
}
