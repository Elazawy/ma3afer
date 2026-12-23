import { observeViewing } from './watch-segments';
import {
  MAX_PLAYBACK_SEGMENTS,
  type StudentProfile,
  type WatchedSegments,
} from '@ma3afer/shared';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { VerifiedPhoneAction } from './VerifiedPhoneAction';
import { fetchStudentHome } from '@/lib/api/onboarding';
import { fetchCurrentSession } from '@/lib/api/auth';
import type { components, operations } from '@/lib/api/generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
} from '@/lib/api/json-request';

export type VideoProgressUpdate = Pick<
  components['schemas']['StudyItemDto'],
  'watchedPercent' | 'remainingViews' | 'viewLimit'
>;

type PlaybackPath =
  operations['authorizeStudentVideoPlayback']['parameters']['path'];
type Playback = components['schemas']['StudentVideoPlaybackDto'];
type PlaybackMessage =
  | 'loadingVideo'
  | 'error'
  | 'unavailable'
  | 'signIn'
  | 'videoNotReady'
  | 'verifyPhone'
  | 'playbackInterrupted'
  | 'viewLimitReached'
  | 'playbackEnded'
  | 'playbackError';
type Copy = AppMessages['study'];

function Watermark({ phone }: { phone: string }) {
  const [position, setPosition] = useState(() => ({
    x: Math.random() * 100,
    y: Math.random() * 100,
  }));

  useEffect(() => {
    const timer = window.setInterval(() => {
      // Move at least a quarter of the available width on every tick.
      const step = 25 + Math.random() * 50;
      const y = Math.random() * 100;
      setPosition(({ x }) => ({ x: (x + step) % 100, y }));
    }, 4000);
    return () => window.clearInterval(timer);
  }, []);

  const { x, y } = position;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-[4%] top-[6%] bottom-[20%] select-none"
    >
      <bdi
        dir="ltr"
        className="absolute rounded bg-black/60 px-2 py-1 text-sm font-bold text-white tabular-nums opacity-60 sm:text-base"
        style={{
          left: x + '%',
          top: y + '%',
          transform: `translate(-${x}%, -${y}%)`,
        }}
      >
        {phone}
      </bdi>
    </div>
  );
}

function ProtectedEmbed({
  frame,
  playback,
  title,
  copy,
}: {
  frame: RefObject<HTMLIFrameElement | null>;
  playback: Playback;
  title: string;
  copy: Copy;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [failed, setFailed] = useState(false);
  const Icon = fullscreen ? Minimize : Maximize;

  useEffect(() => {
    const sync = () =>
      setFullscreen(document.fullscreenElement === wrapper.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  async function toggleFullscreen() {
    try {
      setFailed(false);
      if (fullscreen) await document.exitFullscreen();
      else await wrapper.current?.requestFullscreen();
    } catch {
      setFailed(true);
    }
  }

  return (
    <div
      ref={wrapper}
      className="flex w-full flex-col items-center justify-center overflow-hidden rounded-xl bg-black text-white fullscreen:rounded-none"
    >
      <div className="relative aspect-video w-full max-w-[calc((100dvh-3rem)*16/9)]">
        <iframe
          ref={frame}
          src={playback.embedUrl}
          title={title}
          allow="encrypted-media; autoplay; fullscreen 'none'; picture-in-picture 'none'"
          referrerPolicy="origin"
          className="absolute inset-0 size-full border-0"
        />
        <Watermark phone={playback.verifiedPhone} />
      </div>
      {document.fullscreenEnabled && (
        <Button
          size="sm"
          variant="inverted"
          className="my-0.5 me-2 self-end"
          onClick={() => void toggleFullscreen()}
        >
          <Icon aria-hidden className="size-4" />
          {fullscreen ? copy.exitFullscreen : copy.fullscreen}
        </Button>
      )}
      {failed && <p role="alert">{copy.fullscreenError}</p>}
    </div>
  );
}

function VerifyForPlayback({
  messages,
  onContinue,
}: {
  messages: AppMessages;
  onContinue: () => void;
}) {
  const [profile, setProfile] = useState<StudentProfile>();
  useEffect(() => {
    let active = true;
    void fetchStudentHome().then((result) => {
      if (active && result.state === 'ok') setProfile(result.data.profile);
    });
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="w-full space-y-3">
      <p role="alert" className="font-semibold">
        {messages.study.verifyPhone}
      </p>
      {profile && (
        <VerifiedPhoneAction
          messages={messages}
          profile={profile}
          onContinue={onContinue}
        >
          {messages.studentHome.phoneVerification.title}
        </VerifiedPhoneAction>
      )}
    </div>
  );
}

export function PaidVideoPlayer({
  onProgress,
  path: { courseId, lectureId, itemId },
  title,
  messages,
}: {
  onProgress: (itemId: string, progress: VideoProgressUpdate) => void;
  path: PlaybackPath;
  title: string;
  messages: AppMessages;
}) {
  const copy = messages.study;
  const [attempt, setAttempt] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<Playback | PlaybackMessage>(
    'loadingVideo',
  );
  useEffect(() => {
    const api = buildBrowserApiClient();
    const route =
      '/student/courses/{courseId}/lectures/{lectureId}/items/{itemId}/video/playback';
    const params = { path: { courseId, lectureId, itemId } };
    const viewing = observeViewing(frame, leave);
    const cancellation = new AbortController();
    let inFlight: WatchedSegments = [];
    let active = true;
    let playback: Playback | undefined;
    let renewal: number;
    let expiry: number;
    let deadline = Infinity;

    function release(sessionId: string) {
      void api
        .PATCH(route, {
          params,
          body: {
            sessionId,
            stop: true,
            segments: [...inFlight, ...viewing.take()].slice(
              0,
              MAX_PLAYBACK_SEGMENTS,
            ),
          },
          keepalive: true,
          ...buildJsonRequestInit(),
        })
        .then(({ data }) => {
          if (data) onProgress(itemId, data);
        })
        .catch(() => {
          // A disconnected player's lease expires on the server.
        });
    }

    function cleanup() {
      if (!active) return;
      active = false;
      cancellation.abort();
      viewing.disconnect();
      window.clearTimeout(renewal);
      window.clearTimeout(expiry);
      document.removeEventListener('visibilitychange', checkExpiry);
      window.removeEventListener('pagehide', leave);
      if (playback) release(playback.sessionId);
    }

    function stop(message: PlaybackMessage) {
      if (!active) return;
      cleanup();
      setState(message);
    }

    function leave() {
      stop('playbackEnded');
    }

    function checkExpiry() {
      if (Date.now() >= deadline) stop('unavailable');
    }

    async function requestLease() {
      const options = { params, ...buildJsonRequestInit() };
      if (!playback) {
        const result = await api.POST(route, {
          ...options,
          signal: AbortSignal.any([cancellation.signal, options.signal]),
        });
        return { ...result, started: result.data };
      }
      const result = await api.PATCH(route, {
        ...options,
        body: { sessionId: playback.sessionId, segments: inFlight },
      });
      return { ...result, started: undefined };
    }

    async function authorize(canRefresh = true): Promise<void> {
      checkExpiry();
      if (!active) return;
      try {
        const requestedAt = Date.now();
        if (canRefresh) inFlight = viewing.take();
        const { data, error, response, started } = await requestLease();
        checkExpiry();
        if (!active) {
          if (started) release(started.sessionId);
          return;
        }
        if (response.status === 401 && canRefresh) {
          const session = await fetchCurrentSession();
          if (session.state === 'authenticated') return authorize(false);
        }
        if (!data) {
          if (error?.code === 'PLAYBACK_INACTIVE') {
            playback = undefined;
            return stop('playbackInterrupted');
          }
          if (error?.code === 'VIEW_LIMIT_REACHED') {
            onProgress(itemId, {
              remainingViews: 0,
              viewLimit: error.viewLimit,
            });
            return stop('viewLimitReached');
          }
          if (error?.code === 'VERIFIED_PHONE_REQUIRED')
            return stop('verifyPhone');
          if (response.status === 401 || response.status === 403)
            return stop('signIn');
          if (response.status === 404) return stop('unavailable');
          if (response.status === 409) return stop('videoNotReady');
          return stop('playbackError');
        }
        if (started) playback = started;
        if (!playback?.drmEnabled || !data.verifiedPhone)
          return stop('playbackError');
        // Count network delay against the lease even on a slow device clock.
        deadline = requestedAt + data.validForMs;
        const remaining = deadline - Date.now();
        if (!(remaining > 0)) return stop('unavailable');
        inFlight = [];
        onProgress(itemId, data);
        // The URL authorizes navigation. Keep the original iframe on renewal.
        setState({ ...playback, verifiedPhone: data.verifiedPhone });
        window.clearTimeout(expiry);
        expiry = window.setTimeout(() => stop('unavailable'), remaining);
        if (remaining > 5000) {
          renewal = window.setTimeout(() => void authorize(), 5000);
        }
      } catch {
        stop('error');
      }
    }

    document.addEventListener('visibilitychange', checkExpiry);
    window.addEventListener('pagehide', leave);
    // Ignore a mount that was immediately discarded (including Strict Mode).
    void Promise.resolve().then(() => authorize());
    return cleanup;
  }, [courseId, lectureId, itemId, onProgress, attempt]);

  if (state === 'verifyPhone') {
    return (
      <VerifyForPlayback
        messages={messages}
        onContinue={() => {
          setState('loadingVideo');
          setAttempt((value) => value + 1);
        }}
      />
    );
  }

  if (typeof state === 'string') {
    return (
      <p
        className="w-full font-semibold"
        role={
          state === 'loadingVideo' || state === 'playbackEnded'
            ? 'status'
            : 'alert'
        }
      >
        {copy[state]}
      </p>
    );
  }
  return (
    <ProtectedEmbed frame={frame} playback={state} title={title} copy={copy} />
  );
}
