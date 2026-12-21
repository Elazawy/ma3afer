'use client';

import {
  LECTURE_MESSAGE_IMAGE_TYPES,
  MAX_LECTURE_MESSAGE_IMAGES,
  MAX_LECTURE_MESSAGE_IMAGE_BYTES,
  MAX_LECTURE_MESSAGE_LENGTH,
  lectureImageUploadSchema,
} from '@ma3afer/shared';
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Send, X } from 'lucide-react';
import type { AppMessages } from '@/i18n';
import { Button } from './ui/button';

type Copy = AppMessages['lectureQuestions'];

function Preview({ file }: { file: File }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // Local object URLs never go through the image optimizer.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      alt={file.name}
      className="size-24 rounded-xl border border-line bg-subtle object-contain"
    />
  );
}

export function LectureMessageForm({
  copy,
  answering,
  busy,
  submit,
}: {
  copy: Copy;
  answering: boolean;
  busy: boolean;
  submit: (text: string, files: File[]) => Promise<boolean>;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [invalid, setInvalid] = useState(false);
  const [posting, setPosting] = useState(false);
  const ready = !busy && !posting && (!!text.trim() || !!files.length);

  function add(selected: File[]) {
    if (
      files.length + selected.length > MAX_LECTURE_MESSAGE_IMAGES ||
      selected.some(
        (file) =>
          !lectureImageUploadSchema.shape.mimeType.safeParse(file.type)
            .success ||
          !lectureImageUploadSchema.shape.fileSizeBytes.safeParse(file.size)
            .success,
      )
    ) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setFiles([...files, ...selected]);
  }

  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!ready) return;
        setPosting(true);
        try {
          if (await submit(text.trim(), files)) {
            setFiles([]);
            setText('');
            setInvalid(false);
          }
        } finally {
          setPosting(false);
        }
      }}
    >
      <label className="block text-sm font-bold">
        {answering ? copy.answer : copy.question}
        <textarea
          rows={2}
          maxLength={MAX_LECTURE_MESSAGE_LENGTH}
          disabled={busy}
          placeholder={answering ? undefined : copy.placeholder}
          className="studio-field mt-2 block resize-y leading-loose"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <input
        type="file"
        hidden
        ref={picker}
        aria-label={copy.attach}
        multiple
        accept={LECTURE_MESSAGE_IMAGE_TYPES.join(',')}
        disabled={busy}
        onChange={(event) => {
          add(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
      {!!files.length && (
        <div className="flex flex-wrap gap-3">
          {files.map((file, index) => (
            <div key={index} className="relative">
              <Preview file={file} />
              <Button
                size="sm"
                variant="inverted"
                className="absolute -top-1 -end-1 size-11 p-0"
                disabled={busy}
                aria-label={copy.removeImage.replace('{n}', String(index + 1))}
                onClick={() => {
                  setFiles(files.filter((_, i) => i !== index));
                  setInvalid(false);
                }}
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs leading-loose text-muted">
        {copy.limits
          .replace('{count}', String(MAX_LECTURE_MESSAGE_IMAGES))
          .replace(
            '{size}',
            String(MAX_LECTURE_MESSAGE_IMAGE_BYTES / 1024 / 1024),
          )}
      </p>
      {invalid && (
        <p role="alert" className="text-sm font-semibold text-accent">
          {copy.invalidImage}
        </p>
      )}
      {!answering && (
        <p className="text-sm leading-loose text-muted">{copy.hint}</p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy || files.length >= MAX_LECTURE_MESSAGE_IMAGES}
          onClick={() => picker.current?.click()}
        >
          <ImagePlus className="size-4" aria-hidden />
          {copy.attach}
        </Button>
        <Button type="submit" size="sm" disabled={!ready}>
          <Send className="size-4 rtl:-scale-x-100" aria-hidden />
          {posting && files.length
            ? copy.uploading
            : answering
              ? copy.reply
              : copy.post}
        </Button>
      </div>
    </form>
  );
}
