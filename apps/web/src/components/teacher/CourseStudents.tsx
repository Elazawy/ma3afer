'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Users } from 'lucide-react';
import type { CoursePackage, TeacherCourseStudents } from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DEFAULT_LOCALE, getLocaleDirection, type AppMessages } from '@/i18n';
import { fetchTeacherCourseStudents } from '@/lib/api/teacher-courses';

interface CourseStudentsProps {
  courseId: string;
  packages: CoursePackage[];
  messages: AppMessages;
  apiBaseUrl?: string;
}

export function CourseStudents({
  courseId,
  packages,
  messages,
  apiBaseUrl,
}: CourseStudentsProps) {
  const copy = messages.teacherCourses.students;
  const [open, setOpen] = useState(false);
  const [packageId, setPackageId] = useState('');

  return (
    <section
      aria-labelledby="course-students-heading"
      dir={getLocaleDirection(DEFAULT_LOCALE)}
      className="rounded-2xl border border-line bg-canvas"
    >
      <h2 id="course-students-heading">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="course-students"
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-3 rounded-2xl p-4 text-lg font-extrabold hover:text-accent focus-visible:outline-accent"
        >
          <Users className="size-5" aria-hidden="true" />
          <span className="studio-title">{copy.heading}</span>
          <ChevronDown
            aria-hidden="true"
            className={open ? 'ms-auto size-5 rotate-180' : 'ms-auto size-5'}
          />
        </button>
      </h2>
      <div
        id="course-students"
        hidden={!open}
        className="space-y-4 border-t border-line p-4"
      >
        {packages.length > 0 && (
          <label className="block max-w-sm text-sm font-semibold text-muted">
            {copy.filter}
            <select
              className="studio-field mt-1.5 text-ink"
              value={packageId}
              onChange={(event) => setPackageId(event.target.value)}
            >
              <option value="">{copy.all}</option>
              {packages.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {open && (
          <StudentList
            key={packageId}
            courseId={courseId}
            packageId={packageId || undefined}
            messages={messages}
            apiBaseUrl={apiBaseUrl}
          />
        )}
      </div>
    </section>
  );
}

function StudentList({
  courseId,
  packageId,
  messages,
  apiBaseUrl,
}: Omit<CourseStudentsProps, 'packages'> & { packageId?: string }) {
  const copy = messages.teacherCourses.students;
  const [result, setResult] = useState<TeacherCourseStudents | 'error'>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void fetchTeacherCourseStudents(courseId, packageId, {
      baseUrl: apiBaseUrl,
    }).then((response) => {
      if (active) setResult(response.ok ? response.data : 'error');
    });
    return () => {
      active = false;
    };
  }, [courseId, packageId, apiBaseUrl, attempt]);

  if (!result) return <p role="status">{copy.loading}</p>;
  if (result === 'error') {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="font-bold text-accent">
          {copy.error}
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setResult(undefined);
            setAttempt(attempt + 1);
          }}
        >
          {messages.workspace.retryCta}
        </Button>
      </div>
    );
  }

  return (
    <>
      <p role="status" className="flex items-center gap-2 text-sm font-bold">
        {copy.count}{' '}
        <Badge variant="accent" className="tabular-nums">
          {result.count}
        </Badge>
      </p>
      {result.students.length === 0 ? (
        <p className="text-base text-muted">{copy.empty}</p>
      ) : (
        <ul className="max-h-80 divide-y divide-line overflow-y-auto border-t border-line">
          {result.students.map(({ id, fullNameAr }) => (
            <li key={id} className="py-3 font-semibold wrap-anywhere">
              <bdi>{fullNameAr}</bdi>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
