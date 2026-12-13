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
  badgeVariant: 'default' | 'accent' | 'ink' | 'alert';
  badgeLabel: string;
  headline: string;
  apiStatus: string;
  databaseStatus: string;
  timestamp: string | null;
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
  busy = false,
}: SystemHealthCardShellProps): React.JSX.Element {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={busy || undefined}
      className="max-w-lg"
    >
      <details>
        <summary className="py-3 font-semibold">{copy.sectionTitle}</summary>
        <Badge variant={badgeVariant}>{badgeLabel}</Badge>
        <p className="my-3">{headline}</p>
        <dl className="space-y-2">
          {[
            [copy.apiLabel, apiStatus],
            [copy.databaseLabel, databaseStatus],
            [copy.timestampLabel, timestamp ?? copy.timestampUnavailable],
            [copy.sourceLabel, copy.endpointPath],
          ].map(([label, value]) => (
            <div className="flex flex-wrap justify-between gap-2" key={label}>
              <dt>{label}</dt>
              <dd>
                <bdi>{value}</bdi>
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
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
        badgeVariant="accent"
        badgeLabel={copy.states.ok.badge}
        headline={copy.states.ok.headline}
        apiStatus={copy.states.ok.apiStatus}
        databaseStatus={copy.databaseStates[health.health.database]}
        timestamp={formatLocalizedTimestamp(health.health.timestamp, locale)}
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
