'use client';

import { useState } from 'react';
import { Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import {
  authorizeFreePreviewPlayback,
  type FreePreviewPath,
} from '@/lib/api/free-preview';

interface FreePreviewPlayerProps {
  path: FreePreviewPath;
  title: string;
  copy: AppMessages['publicCourse']['preview'];
  children: React.ReactNode;
}

type PreviewState =
  | { status: 'closed' | 'loading' }
  | { status: 'open'; embedUrl: string }
  | { status: 'error'; message: string };

export function FreePreviewPlayer({
  path,
  title,
  copy,
  children,
}: FreePreviewPlayerProps) {
  const [state, setState] = useState<PreviewState>({ status: 'closed' });
  const open = state.status === 'open';
  const loading = state.status === 'loading';
  const label = open ? copy.close : loading ? copy.loading : copy.play;
  const Icon = open ? X : Play;

  async function togglePreview() {
    if (open) {
      setState({ status: 'closed' });
      return;
    }

    setState({ status: 'loading' });
    const result = await authorizeFreePreviewPlayback(path);
    if (result.ok) {
      setState({ status: 'open', embedUrl: result.data.embedUrl });
    } else {
      setState({
        status: 'error',
        message: result.status === 404 ? copy.unavailable : copy.error,
      });
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <Button
          size="sm"
          variant={open ? 'outline' : 'default'}
          aria-expanded={open}
          aria-label={`${label} — ${title}`}
          disabled={loading}
          onClick={togglePreview}
        >
          <Icon className="size-4" aria-hidden="true" />
          {label}
        </Button>
      </div>
      {state.status === 'error' && (
        <p role="alert" className="w-full font-semibold text-accent">
          {state.message}
        </p>
      )}
      {open && (
        <iframe
          src={state.embedUrl}
          title={title}
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="origin"
          className="aspect-video w-full rounded-xl border-0 bg-contrast"
        />
      )}
    </>
  );
}
