import { MAX_PLAYBACK_SEGMENTS, type WatchedSegments } from '@ma3afer/shared';

function decode(value: unknown) {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

// Bunny's Player.js protocol. Listen only to the signed iframe in this player.
export function observeViewing(
  frame: { current: HTMLIFrameElement | null },
  ended: () => void,
) {
  let playing = false;
  let last: { position: number; time: number } | undefined;
  const pending: WatchedSegments = [];
  // Player.js may report the seek destination immediately before "seeked".
  // Keep the latest interval provisional until a following sample confirms it.
  let candidate: WatchedSegments[number] | undefined;
  function confirm() {
    if (!candidate) return;
    const tail = pending.at(-1);
    if (tail && tail.endMs === candidate.startMs) tail.endMs = candidate.endMs;
    else if (pending.length < MAX_PLAYBACK_SEGMENTS) pending.push(candidate);
    candidate = undefined;
  }

  function confirmSettled() {
    if (!last || performance.now() - last.time > 150) confirm();
  }

  function receive(message: MessageEvent) {
    const player = frame.current;
    if (
      !player ||
      message.source !== player.contentWindow ||
      message.origin !== new URL(player.src).origin
    )
      return;
    const data = decode(message.data) as {
      context?: string;
      event?: string;
      value?: unknown;
    } | null;
    if (data?.context !== 'player.js') return;
    switch (data.event) {
      case 'ready':
        for (const value of [
          'play',
          'pause',
          'seeked',
          'ended',
          'timeupdate',
        ]) {
          player.contentWindow?.postMessage(
            JSON.stringify({
              context: 'player.js',
              version: '0.0.11',
              method: 'addEventListener',
              value,
              listener: crypto.randomUUID(),
            }),
            message.origin,
          );
        }
        break;
      case 'play':
        playing = true;
        break;
      case 'pause':
        playing = false;
        last = undefined;
        break;
      case 'seeked':
        confirmSettled();
        candidate = undefined;
        last = undefined;
        break;
      case 'ended':
        ended();
        break;
      case 'timeupdate': {
        const timing = decode(data.value) as { seconds?: number } | null;
        const seconds = timing?.seconds;
        if (
          !playing ||
          typeof seconds !== 'number' ||
          !Number.isFinite(seconds) ||
          seconds < 0
        )
          return;
        const position = Math.round(seconds * 1000);
        const time = performance.now();
        confirm();
        const previous = last;
        last = { position, time };
        if (!previous) return;
        const elapsed = time - previous.time;
        const delta = position - previous.position;
        // A seek may deliver timeupdate before seeked. Drop discontinuities,
        // including jumps after a long gap in observations.
        if (delta <= 0 || elapsed > 2500 || delta > elapsed * 2 + 150) return;
        candidate = { startMs: previous.position, endMs: position };
      }
    }
  }
  window.addEventListener('message', receive);
  return {
    take: () => {
      confirmSettled();
      return pending.splice(0);
    },
    disconnect: () => {
      confirm();
      window.removeEventListener('message', receive);
    },
  };
}
