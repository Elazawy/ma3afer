import { Activity, Database, Server } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  formatLocalizedTimestamp,
  type AppMessages,
  type Locale,
} from '@/i18n';
import { fetchSystemHealth, type SystemHealthResult } from '@/lib/api/health';

interface SystemHealthPanelProps {
  health: SystemHealthResult;
  locale: Locale;
  copy: AppMessages['systemHealth'];
}

interface SystemHealthCardShellProps {
  copy: AppMessages['systemHealth'];
  badgeVariant: 'default' | 'flare' | 'ink' | 'alert';
  badgeLabel: string;
  headline: string;
  apiStatus: string;
  databaseStatus: string;
  timestamp: string | null;
  meterClass: string;
  highlightHeadline?: boolean;
  busy?: boolean;
}

function SystemHealthCardShell({
  copy,
  badgeVariant,
  badgeLabel,
  headline,
  apiStatus,
  databaseStatus,
  timestamp,
  meterClass,
  highlightHeadline = false,
  busy = false,
}: SystemHealthCardShellProps): React.JSX.Element {
  return (
    <section
      id="system-health"
      role="status"
      aria-live="polite"
      aria-busy={busy ? 'true' : undefined}
      aria-labelledby="system-health-heading"
      className="border-2 border-[var(--color-border)] bg-[var(--color-canvas)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--color-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
          <h2 id="system-health-heading" className="text-sm font-extrabold">
            {'// '}
            {copy.sectionTitle}
          </h2>
        </div>
        <Badge variant={badgeVariant} className="shrink-0 whitespace-nowrap">
          {badgeLabel}
        </Badge>
      </div>

      <div className="divide-y-2 divide-[var(--color-border)]">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span>{copy.sourceLabel}</span>
            <code dir="ltr" className="tabular-telemetry font-mono font-bold">
              {copy.endpointPath}
            </code>
          </div>
          <p
            className={
              highlightHeadline
                ? 'mt-2.5 border-2 border-[var(--color-border)] bg-[var(--color-flare-slab)] px-3 py-2 font-body text-sm font-bold leading-relaxed text-[var(--color-cyan-display)]'
                : 'mt-2 font-body text-sm font-bold leading-relaxed'
            }
          >
            {headline}
          </p>
        </div>

        <dl className="divide-y-2 divide-[var(--color-border)]">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="flex items-center gap-2 text-xs font-bold sm:text-sm">
              <Server className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.apiLabel}</span>
            </dt>
            <dd className="text-sm font-black sm:text-base">{apiStatus}</dd>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="flex items-center gap-2 text-xs font-bold sm:text-sm">
              <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.databaseLabel}</span>
            </dt>
            <dd className="text-sm font-black sm:text-base">
              {databaseStatus}
            </dd>
          </div>
        </dl>

        <div className="space-y-3 px-4 py-3">
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span>{copy.timestampLabel}</span>
            <span className="tabular-telemetry">
              {timestamp ?? copy.timestampUnavailable}
            </span>
          </div>

          <div
            aria-hidden="true"
            className={`h-3 w-full border-2 border-[var(--color-border)] ${meterClass}`}
          />
        </div>
      </div>
    </section>
  );
}

export function SystemHealthPanel({
  health,
  locale,
  copy,
}: SystemHealthPanelProps): React.JSX.Element {
  if (health.state === 'ok') {
    return (
      <SystemHealthCardShell
        copy={copy}
        badgeVariant="flare"
        badgeLabel={copy.states.ok.badge}
        headline={copy.states.ok.headline}
        apiStatus={copy.states.ok.apiStatus}
        databaseStatus={copy.databaseStates[health.health.database]}
        timestamp={formatLocalizedTimestamp(health.health.timestamp, locale)}
        meterClass="duotone-stripe-meter"
      />
    );
  }

  if (health.state === 'degraded') {
    const databaseStatus = copy.databaseStates[health.health.database];
    const headline =
      health.health.database === 'down'
        ? copy.states.degraded.headlineDatabaseDown
        : copy.states.degraded.headlineDatabaseUp;

    return (
      <SystemHealthCardShell
        copy={copy}
        badgeVariant="alert"
        badgeLabel={copy.states.degraded.badge}
        headline={headline}
        apiStatus={copy.states.degraded.apiStatus}
        databaseStatus={databaseStatus}
        timestamp={formatLocalizedTimestamp(health.health.timestamp, locale)}
        meterClass="duotone-stripe-degraded"
      />
    );
  }

  return (
    <SystemHealthCardShell
      copy={copy}
      badgeVariant="ink"
      badgeLabel={copy.states.unreachable.badge}
      headline={copy.states.unreachable.reasons[health.reason]}
      apiStatus={copy.states.unreachable.apiStatus}
      databaseStatus={copy.databaseStates.unknown}
      timestamp={null}
      meterClass="duotone-stripe-degraded"
      highlightHeadline
    />
  );
}

export function SystemHealthPanelFallback({
  copy,
}: {
  copy: AppMessages['systemHealth'];
}): React.JSX.Element {
  return (
    <SystemHealthCardShell
      copy={copy}
      badgeVariant="default"
      badgeLabel={copy.states.loading.badge}
      headline={copy.states.loading.headline}
      apiStatus={copy.states.loading.apiStatus}
      databaseStatus={copy.states.loading.databaseStatus}
      timestamp={null}
      meterClass="duotone-stripe-meter"
      busy
    />
  );
}

export async function LiveSystemHealthPanel({
  locale,
  copy,
}: {
  locale: Locale;
  copy: AppMessages['systemHealth'];
}): Promise<React.JSX.Element> {
  const health = await fetchSystemHealth();

  return <SystemHealthPanel health={health} locale={locale} copy={copy} />;
}
