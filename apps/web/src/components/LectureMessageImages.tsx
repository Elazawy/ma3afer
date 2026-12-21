'use client';

import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { AppMessages } from '@/i18n';
import { Button } from './ui/button';

type Copy = AppMessages['lectureQuestions'];

function ImageViewer({
  src,
  alt,
  copy,
}: {
  src: string;
  alt: string;
  copy: Copy;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const [dialogFailed, setDialogFailed] = useState(false);
  // The optimizer cannot send the current user's session cookie.
  return (
    <>
      <button
        type="button"
        aria-label={failed ? copy.imageFailed + ' ' + alt : alt}
        aria-haspopup={failed ? undefined : 'dialog'}
        className="min-h-11 min-w-11 rounded-xl border border-line bg-subtle p-1 focus-visible:outline-accent"
        onClick={() => {
          if (failed) return setFailed(false);
          setDialogFailed(false);
          dialog.current?.showModal();
        }}
      >
        {failed ? (
          <span className="p-2 text-sm text-accent">{copy.imageFailed}</span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            loading="lazy"
            alt={alt}
            onError={() => setFailed(true)}
            className="h-28 w-32 max-w-full rounded-lg object-contain"
          />
        )}
      </button>
      <dialog
        ref={dialog}
        aria-label={alt}
        className="fixed inset-0 m-auto max-w-[95vw] rounded-2xl bg-canvas p-3 text-ink backdrop:bg-black/70"
      >
        <div className="mb-2 flex items-center justify-between gap-4">
          <p className="font-semibold">{alt}</p>
          <Button
            variant="outline"
            size="sm"
            className="size-11 p-0"
            aria-label={copy.closeImage}
            onClick={() => dialog.current?.close()}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
        {dialogFailed ? (
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => setDialogFailed(false)}
          >
            {copy.imageFailed}
          </Button>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            onError={() => setDialogFailed(true)}
            src={src}
            loading="lazy"
            alt={alt}
            className="mx-auto max-h-[75dvh] max-w-full object-contain"
          />
        )}
      </dialog>
    </>
  );
}

export function LectureMessageImages({
  base,
  ids,
  label,
  copy,
}: {
  base: string;
  ids?: string[];
  label: string;
  copy: Copy;
}) {
  if (!ids?.length) return null;
  return (
    <div className="flex flex-wrap gap-2 py-1">
      {ids.map((id, index) => (
        <ImageViewer
          key={id}
          src={base + '/' + id}
          alt={label.replace('{n}', String(index + 1))}
          copy={copy}
        />
      ))}
    </div>
  );
}
