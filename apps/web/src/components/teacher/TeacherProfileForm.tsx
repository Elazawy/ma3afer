'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  MAX_TEACHER_BIO_LENGTH,
  MAX_VIDEO_URL_LENGTH,
  teacherProfileSchema,
  type TeacherProfile,
} from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { saveTeacherProfile } from '@/lib/api/teacher-profile';

interface TeacherProfileFormProps {
  teacherId: string;
  profile: TeacherProfile;
  copy: AppMessages['teacherProfile'];
  apiBaseUrl?: string;
}

export function TeacherProfileForm({
  teacherId,
  profile,
  copy,
  apiBaseUrl,
}: TeacherProfileFormProps) {
  const [status, setStatus] = useState<
    'idle' | 'saving' | 'saved' | 'invalidUrl' | 'failed'
  >('idle');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const parsed = teacherProfileSchema.safeParse({
      bio: String(fields.get('bio')).trim() || null,
      introVideoUrl: String(fields.get('introVideoUrl')).trim() || null,
    });
    if (!parsed.success) {
      setStatus('invalidUrl');
      return;
    }
    setStatus('saving');
    const result = await saveTeacherProfile(parsed.data, {
      baseUrl: apiBaseUrl,
    });
    setStatus(result.ok ? 'saved' : 'failed');
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      onChange={() => setStatus('idle')}
      aria-labelledby="profile-heading"
      className="space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="profile-heading"
          className="studio-title text-lg font-extrabold"
        >
          {copy.heading}
        </h2>
        <Link
          className="text-sm font-bold underline underline-offset-4 hover:text-accent"
          href={`/teachers/${teacherId}`}
          prefetch={false}
        >
          {copy.view}
        </Link>
      </div>
      <p className="text-sm leading-relaxed text-muted">{copy.hint}</p>
      <fieldset
        className="space-y-4 disabled:opacity-60"
        aria-busy={status === 'saving'}
        disabled={status === 'saving'}
      >
        <label className="block text-sm font-bold">
          {copy.bio}
          <textarea
            className="studio-field mt-1.5"
            name="bio"
            maxLength={MAX_TEACHER_BIO_LENGTH}
            defaultValue={profile.bio ?? ''}
            rows={4}
          />
        </label>
        <label className="block text-sm font-bold">
          {copy.introVideoUrl}
          <input
            name="introVideoUrl"
            type="url"
            dir="ltr"
            className="studio-field mt-1.5"
            placeholder="https://"
            maxLength={MAX_VIDEO_URL_LENGTH}
            defaultValue={profile.introVideoUrl ?? ''}
            aria-invalid={status === 'invalidUrl'}
            aria-describedby={
              status === 'invalidUrl' ? 'intro-url-error' : undefined
            }
          />
        </label>
        {status === 'invalidUrl' && (
          <p
            role="alert"
            id="intro-url-error"
            className="text-sm font-bold text-accent"
          >
            {copy.invalidUrl}
          </p>
        )}
        <Button type="submit">
          {status === 'saving' ? copy.saving : copy.save}
        </Button>
      </fieldset>
      {status === 'saving' && (
        <p role="status" className="sr-only">
          {copy.saving}
        </p>
      )}
      {status === 'saved' && (
        <p role="status" className="text-sm font-bold">
          {copy.saved}
        </p>
      )}
      {status === 'failed' && (
        <p role="alert" className="text-sm font-bold text-accent">
          {copy.failed}
        </p>
      )}
    </form>
  );
}
