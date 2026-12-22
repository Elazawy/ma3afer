'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Users } from 'lucide-react';
import type {
  CoursePackage,
  TeacherCourseStudents,
  TeacherStudentReport,
} from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DEFAULT_LOCALE, getLocaleDirection, type AppMessages } from '@/i18n';
import {
  fetchTeacherCourseStudents,
  fetchTeacherStudentReport,
} from '@/lib/api/teacher-courses';
import { StudentReport } from './StudentReport';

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
          <StudentPanel
            key={packageId}
            packages={packages}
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

function StudentPanel(props: CourseStudentsProps & { packageId?: string }) {
  const [profileId, setProfileId] = useState<string>();
  return (
    <>
      {profileId && (
        <Button
          autoFocus
          size="sm"
          variant="outline"
          onClick={() => setProfileId(undefined)}
        >
          {props.messages.teacherCourses.report.back}
        </Button>
      )}
      <StudentContent
        key={profileId ?? 'list'}
        {...props}
        profileId={profileId}
        onSelect={setProfileId}
      />
    </>
  );
}

function StudentContent({
  courseId,
  packageId,
  packages,
  messages,
  apiBaseUrl,
  profileId,
  onSelect,
}: CourseStudentsProps & {
  packageId?: string;
  profileId?: string;
  onSelect: (id: string) => void;
}) {
  const { students: copy, report } = messages.teacherCourses;
  const feedback = profileId ? report : copy;
  const [loaded, setLoaded] = useState<{
    packages: CoursePackage[];
    result: TeacherCourseStudents | TeacherStudentReport | 'error';
  }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const options = { baseUrl: apiBaseUrl };
    const request = profileId
      ? fetchTeacherStudentReport(courseId, profileId, packageId, options)
      : fetchTeacherCourseStudents(courseId, packageId, options);
    void request.then((response) => {
      if (active)
        setLoaded({ packages, result: response.ok ? response.data : 'error' });
    });
    return () => {
      active = false;
    };
  }, [courseId, profileId, packageId, packages, apiBaseUrl, attempt]);

  // A Package edit in this editor can change either scope without changing its ID.
  const result = loaded?.packages === packages ? loaded.result : undefined;
  if (!result) return <p role="status">{feedback.loading}</p>;
  if (result === 'error') {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="font-bold text-accent">
          {feedback.error}
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setLoaded(undefined);
            setAttempt(attempt + 1);
          }}
        >
          {messages.workspace.retryCta}
        </Button>
      </div>
    );
  }

  if ('lectures' in result)
    return <StudentReport report={result} copy={report} />;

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
            <li
              key={id}
              className="flex items-center justify-between gap-3 py-3 font-semibold wrap-anywhere"
            >
              <bdi>{fullNameAr}</bdi>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                aria-label={`${messages.teacherCourses.report.open} — ${fullNameAr}`}
                onClick={() => onSelect(id)}
              >
                {messages.teacherCourses.report.open}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
