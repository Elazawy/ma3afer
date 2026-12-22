'use client';

import type { TeacherStudentReport } from '@ma3afer/shared';
import { Badge } from '@/components/ui/badge';
import type { AppMessages } from '@/i18n';

type ReportCopy = AppMessages['teacherCourses']['report'];
type ReportLecture = TeacherStudentReport['lectures'][number];

export function StudentReport({
  report,
  copy,
}: {
  report: TeacherStudentReport;
  copy: ReportCopy;
}) {
  return (
    <section
      aria-labelledby="student-report-heading"
      className="space-y-4 wrap-anywhere"
    >
      <header className="space-y-1">
        <h3
          id="student-report-heading"
          className="studio-title text-xl font-extrabold"
        >
          {copy.heading} — <bdi>{report.studentName}</bdi>
        </h3>
        <p className="font-semibold text-muted">
          <bdi>{report.courseTitle}</bdi>
          {report.packageName && (
            <>
              {' '}
              · <bdi>{report.packageName}</bdi>
            </>
          )}
        </p>
      </header>
      {report.lectures.length === 0 && <p>{copy.empty}</p>}
      <ol className="divide-y divide-line border-t border-line">
        {report.lectures.map((lecture) => (
          <LectureProgress key={lecture.id} lecture={lecture} copy={copy} />
        ))}
      </ol>
    </section>
  );
}

function LectureProgress({
  lecture,
  copy,
}: {
  lecture: ReportLecture;
  copy: ReportCopy;
}) {
  const { videos, quizzes, completed } = lecture;
  const started = videos.some((video) => video.started);
  const status = completed
    ? copy.completed
    : started
      ? copy.partial
      : copy.unstarted;
  return (
    <li className="space-y-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-lg font-bold">
          <span className="me-2 text-sm text-muted">
            <bdi>{lecture.sectionTitle}</bdi>
          </span>
          <bdi>{lecture.title}</bdi>
        </h4>
        <Badge variant={completed ? 'accent' : 'default'}>
          {videos.length ? status : copy.noVideos}
        </Badge>
      </div>
      <div className="grid gap-5 md:grid-cols-2 md:gap-10">
        {videos.length > 0 && (
          <div className="space-y-3">
            <h5 className="text-sm font-bold text-muted">{copy.videos}</h5>
            {videos.map((video) => (
              <div key={video.id}>
                <div className="flex flex-wrap justify-between gap-2">
                  <bdi>{video.title}</bdi>
                  <span className="text-sm font-bold tabular-nums">
                    {video.watchedPercent ? (
                      <bdi dir="ltr">{video.watchedPercent}%</bdi>
                    ) : video.started ? (
                      copy.partial
                    ) : (
                      copy.unstarted
                    )}
                  </span>
                </div>
                <progress
                  aria-label={video.title}
                  className="mt-1.5 block h-2 w-full appearance-none overflow-hidden rounded-full bg-line [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary"
                  max={100}
                  value={video.watchedPercent}
                />
              </div>
            ))}
          </div>
        )}
        {quizzes.length > 0 && (
          <div className="space-y-3">
            <h5 className="text-sm font-bold text-muted">{copy.quizzes}</h5>
            {quizzes.map((quiz) => {
              const passed = quiz.attempts.some((attempt) => attempt.passed);
              return (
                <div key={quiz.id} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <bdi className="font-semibold">{quiz.title}</bdi>
                    <Badge variant={passed ? 'accent' : 'default'}>
                      {passed
                        ? copy.passed
                        : quiz.attempts.length
                          ? copy.failed
                          : copy.ungraded}
                    </Badge>
                  </div>
                  {quiz.attempts.map((attempt) => (
                    <p
                      key={attempt.number}
                      className="flex flex-wrap items-center gap-3 text-base tabular-nums"
                    >
                      {copy.attempt} {attempt.number}
                      <bdi dir="ltr" className="font-bold">
                        {attempt.correctCount}/{attempt.questionCount}
                      </bdi>
                      <span className="text-muted">
                        {attempt.passed ? copy.passed : copy.failed}
                      </span>
                    </p>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </li>
  );
}
