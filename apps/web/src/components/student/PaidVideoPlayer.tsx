'use client';

import { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { fetchCurrentSession } from '@/lib/api/auth';
import type { components, operations } from '@/lib/api/generated/schema';
import {
  buildBrowserApiClient,
  buildJsonRequestInit,
} from '@/lib/api/json-request';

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
  playback,
  title,
  copy,
}: {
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

export function PaidVideoPlayer({
  path: { courseId, lectureId, itemId },
  title,
  copy,
}: {
  path: PlaybackPath;
  title: string;
  copy: Copy;
}) {
  const [state, setState] = useState<Playback | PlaybackMessage>(
    'loadingVideo',
  );
  useEffect(() => {
    let active = true;
    let renewal: number;
    let expiry: number;
    let deadline = Infinity;

    function cleanup() {
      active = false;
      window.clearTimeout(renewal);
      window.clearTimeout(expiry);
      document.removeEventListener('visibilitychange', checkExpiry);
    }

    function stop(message: PlaybackMessage) {
      if (!active) return;
      cleanup();
      setState(message);
    }

    function checkExpiry() {
      if (Date.now() >= deadline) stop('unavailable');
    }

    async function authorize(canRefresh = true): Promise<void> {
      checkExpiry();
      if (!active) return;
      try {
        const requestedAt = Date.now();
        const { data, error, response } = await buildBrowserApiClient().POST(
          '/student/courses/{courseId}/lectures/{lectureId}/items/{itemId}/video/playback',
          {
            params: { path: { courseId, lectureId, itemId } },
            ...buildJsonRequestInit(),
          },
        );
        checkExpiry();
        if (!active) return;
        if (response.status === 401 && canRefresh) {
          const session = await fetchCurrentSession();
          if (session.state === 'authenticated') return authorize(false);
        }
        if (!data) {
          if (error?.code === 'VERIFIED_PHONE_REQUIRED')
            return stop('verifyPhone');
          if (response.status === 401 || response.status === 403)
            return stop('signIn');
          if (response.status === 404) return stop('unavailable');
          if (response.status === 409) return stop('videoNotReady');
          return stop('playbackError');
        }
        if (!data.drmEnabled || !data.verifiedPhone)
          return stop('playbackError');
        // Use the API's remaining lifetime even if the device clock is slow.
        // Starting at request time also accounts for network delay.
        deadline = requestedAt + data.validForMs;
        const remaining = deadline - Date.now();
        if (!(remaining > 0)) return stop('unavailable');

        // Embed tokens authorize navigation. Replacing the iframe on every
        // successful recheck would rewind the same Video to the beginning.
        setState((previous) =>
          typeof previous === 'object' &&
          previous.embedUrl.split('?')[0] === data.embedUrl.split('?')[0]
            ? { ...data, embedUrl: previous.embedUrl }
            : data,
        );
        window.clearTimeout(expiry);
        expiry = window.setTimeout(() => stop('unavailable'), remaining);
        if (remaining > 10_000) {
          renewal = window.setTimeout(
            () => void authorize(),
            remaining - 10_000,
          );
        }
      } catch {
        stop('error');
      }
    }

    document.addEventListener('visibilitychange', checkExpiry);
    void authorize();
    return cleanup;
  }, [courseId, lectureId, itemId]);

  if (typeof state === 'string') {
    return (
      <p
        className="w-full font-semibold"
        role={state === 'loadingVideo' ? 'status' : 'alert'}
      >
        {copy[state]}
      </p>
    );
  }
  return <ProtectedEmbed playback={state} title={title} copy={copy} />;
}
