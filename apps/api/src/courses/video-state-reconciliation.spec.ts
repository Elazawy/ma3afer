import {
  mergeWebhookAndSnapshot,
  reconcileVideoState,
  type ReconcilableVideoState,
} from './video-state-reconciliation';
import type { BunnyStreamVideoSnapshot } from '../bunny-stream/bunny-stream.client';

const T0 = new Date('2026-12-14T10:00:00.000Z');
const T1 = new Date('2026-12-14T10:05:00.000Z');
const T2 = new Date('2026-12-14T10:10:00.000Z');

const BASE_VIDEO: ReconcilableVideoState = {
  status: 'UPLOADING',
  drmReady: false,
  encodeProgress: 0,
  durationSeconds: null,
  failureReason: null,
  uploadedAt: null,
  readyAt: null,
};

function makeSnapshot(
  overrides: Partial<BunnyStreamVideoSnapshot> = {},
): BunnyStreamVideoSnapshot {
  return {
    libraryId: '12345',
    videoId: 'bunny-guid-1',
    phase: 'PROCESSING',
    transcodingComplete: false,
    drmReady: false,
    encodeProgress: 40,
    durationSeconds: null,
    failureReason: null,
    ...overrides,
  };
}

describe('reconcileVideoState', () => {
  it('advances UPLOADING -> PROCESSING monotonically without regressing', () => {
    const first = reconcileVideoState(
      BASE_VIDEO,
      makeSnapshot({ encodeProgress: 45 }),
      T1,
    );
    expect(first).toEqual({
      changed: true,
      patch: {
        status: 'PROCESSING',
        drmReady: false,
        encodeProgress: 45,
        durationSeconds: null,
        failureReason: null,
        uploadedAt: T1,
        readyAt: null,
      },
    });

    const processingState: ReconcilableVideoState = {
      ...BASE_VIDEO,
      status: 'PROCESSING',
      encodeProgress: 45,
      uploadedAt: T1,
    };

    expect(
      reconcileVideoState(
        processingState,
        makeSnapshot({ phase: 'UPLOADING', encodeProgress: 0 }),
        T2,
      ),
    ).toEqual({ changed: false });

    expect(
      reconcileVideoState(
        processingState,
        makeSnapshot({ encodeProgress: 20 }),
        T2,
      ),
    ).toEqual({ changed: false });
  });

  it('requires both transcodingComplete AND drmReady before transitioning to READY', () => {
    const processingState: ReconcilableVideoState = {
      ...BASE_VIDEO,
      status: 'PROCESSING',
      encodeProgress: 80,
      uploadedAt: T0,
    };

    const transcodeOnly = reconcileVideoState(
      processingState,
      makeSnapshot({
        phase: 'FINISHED',
        transcodingComplete: true,
        drmReady: false,
        encodeProgress: 100,
        durationSeconds: 320,
      }),
      T1,
    );
    expect(transcodeOnly).toEqual({
      changed: true,
      patch: {
        status: 'PROCESSING',
        drmReady: false,
        encodeProgress: 100,
        durationSeconds: 320,
        failureReason: null,
        uploadedAt: T0,
        readyAt: null,
      },
    });

    const ready = reconcileVideoState(
      {
        ...processingState,
        encodeProgress: 100,
        durationSeconds: 320,
      },
      makeSnapshot({
        phase: 'FINISHED',
        transcodingComplete: true,
        drmReady: true,
        encodeProgress: 100,
        durationSeconds: 320,
      }),
      T2,
    );
    expect(ready).toEqual({
      changed: true,
      patch: {
        status: 'READY',
        drmReady: true,
        encodeProgress: 100,
        durationSeconds: 320,
        failureReason: null,
        uploadedAt: T0,
        readyAt: T2,
      },
    });
  });

  it('treats READY and FAILED as terminal for a given Bunny video', () => {
    const readyState: ReconcilableVideoState = {
      status: 'READY',
      drmReady: true,
      encodeProgress: 100,
      durationSeconds: 320,
      failureReason: null,
      uploadedAt: T0,
      readyAt: T1,
    };
    expect(
      reconcileVideoState(
        readyState,
        makeSnapshot({ phase: 'PROCESSING' }),
        T2,
      ),
    ).toEqual({ changed: false });
    expect(
      reconcileVideoState(readyState, makeSnapshot({ phase: 'FAILED' }), T2),
    ).toEqual({ changed: false });

    const failedState: ReconcilableVideoState = {
      ...BASE_VIDEO,
      status: 'FAILED',
      failureReason: 'فشل التشفير',
    };
    expect(
      reconcileVideoState(
        failedState,
        makeSnapshot({
          phase: 'FINISHED',
          transcodingComplete: true,
          drmReady: true,
        }),
        T2,
      ),
    ).toEqual({ changed: false });
  });
});

describe('mergeWebhookAndSnapshot', () => {
  it('never promotes webhook Status 4 (ResolutionFinished) or Status 3 without drmReady to READY', () => {
    expect(
      mergeWebhookAndSnapshot(
        4,
        makeSnapshot({ phase: 'PROCESSING', encodeProgress: 50 }),
        '12345',
        'bunny-guid-1',
      ),
    ).toMatchObject({
      phase: 'PROCESSING',
      drmReady: false,
      encodeProgress: 50,
    });

    expect(
      mergeWebhookAndSnapshot(3, null, '12345', 'bunny-guid-1'),
    ).toMatchObject({
      phase: 'PROCESSING',
      transcodingComplete: false,
      drmReady: false,
    });

    expect(
      mergeWebhookAndSnapshot(
        3,
        makeSnapshot({
          phase: 'FINISHED',
          transcodingComplete: true,
          drmReady: false,
          encodeProgress: 100,
        }),
        '12345',
        'bunny-guid-1',
      ),
    ).toMatchObject({
      phase: 'FINISHED',
      transcodingComplete: true,
      drmReady: false,
    });

    expect(
      mergeWebhookAndSnapshot(
        3,
        makeSnapshot({
          phase: 'FINISHED',
          transcodingComplete: true,
          drmReady: true,
          encodeProgress: 100,
          durationSeconds: 400,
        }),
        '12345',
        'bunny-guid-1',
      ),
    ).toMatchObject({
      phase: 'FINISHED',
      transcodingComplete: true,
      drmReady: true,
      durationSeconds: 400,
    });
  });

  it('forces FAILED for webhook Status 5 and 8, and ignores metadata-only Status 9/10', () => {
    expect(
      mergeWebhookAndSnapshot(5, null, '12345', 'bunny-guid-1'),
    ).toMatchObject({
      phase: 'FAILED',
      drmReady: false,
    });
    expect(
      mergeWebhookAndSnapshot(8, null, '12345', 'bunny-guid-1'),
    ).toMatchObject({
      phase: 'FAILED',
      drmReady: false,
    });
    expect(
      mergeWebhookAndSnapshot(9, null, '12345', 'bunny-guid-1'),
    ).toBeNull();
    expect(
      mergeWebhookAndSnapshot(10, null, '12345', 'bunny-guid-1'),
    ).toBeNull();
  });
});
