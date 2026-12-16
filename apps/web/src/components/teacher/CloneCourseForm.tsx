'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { getRolloverAcademicYears, type TeacherCourse } from '@ma3afer/shared';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AppMessages } from '@/i18n';
import { cloneTeacherCourse } from '@/lib/api/teacher-courses';
import { mapCourseMutationError } from './course-form-helpers';

export function CloneCourseForm({
  course,
  copy,
  apiBaseUrl,
}: {
  course: TeacherCourse;
  copy: AppMessages['teacherCourses'];
  apiBaseUrl?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const years = getRolloverAcademicYears(course.academicYear);
  if (!years.length) return null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const academicYear = String(
      new FormData(event.currentTarget).get('academicYear'),
    );
    setPending(true);
    setError(null);
    const result = await cloneTeacherCourse(
      course.id,
      { academicYear },
      { baseUrl: apiBaseUrl },
    );
    if (!result.ok) {
      setError(
        mapCourseMutationError(result, copy.errors, copy.clone.error).formError,
      );
      setPending(false);
      return;
    }
    router.push('/teacher/courses/' + result.data.course.id);
  }

  return (
    <form
      onSubmit={onSubmit}
      aria-busy={pending}
      className="space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-6"
    >
      <h2 className="text-lg font-extrabold">{copy.clone.heading}</h2>
      <div>
        <label
          htmlFor="clone-year"
          className="mb-1.5 block text-sm font-semibold text-muted"
        >
          {copy.clone.year}
        </label>
        <select
          id="clone-year"
          name="academicYear"
          dir="ltr"
          className="studio-field font-mono tabular-nums"
          disabled={pending}
        >
          {Array.from(years, (year) => (
            <option key={year}>{year}</option>
          ))}
        </select>
      </div>
      <span role="status" className="sr-only">
        {pending ? copy.clone.pending : null}
      </span>
      {error && (
        <p role="alert" className="text-sm font-bold text-accent">
          {error}
        </p>
      )}
      <Button type="submit" variant="outline" disabled={pending}>
        <Copy className="size-4" aria-hidden="true" />
        {pending ? copy.clone.pending : copy.clone.action}
      </Button>
    </form>
  );
}
