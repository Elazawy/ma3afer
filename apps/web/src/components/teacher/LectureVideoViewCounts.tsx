'use client';

import { useEffect, useState } from 'react';
import type { LectureVideoViewCount } from '@ma3afer/shared';
import { Button } from '@/components/ui/button';
import { fetchLectureVideoViewCounts } from '@/lib/api/teacher-courses';
import type { CourseOutlineCopy } from './course-outline-helpers';

export function LectureVideoViewCounts({
  courseId,
  lectureId,
  copy,
  apiBaseUrl,
}: {
  courseId: string;
  lectureId: string;
  copy: CourseOutlineCopy['viewCounts'];
  apiBaseUrl?: string;
}) {
  const [videos, setVideos] = useState<LectureVideoViewCount[] | 'error'>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void fetchLectureVideoViewCounts(courseId, lectureId, {
      baseUrl: apiBaseUrl,
    }).then((result) => {
      if (active) setVideos(result.ok ? result.data : 'error');
    });
    return () => {
      active = false;
    };
  }, [courseId, lectureId, apiBaseUrl, attempt]);

  if (!videos)
    return (
      <p role="status" className="mt-3">
        {copy.loading}
      </p>
    );
  if (videos === 'error') {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p role="alert" className="text-accent">
          {copy.error}
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setVideos(undefined);
            setAttempt(attempt + 1);
          }}
        >
          {copy.retry}
        </Button>
      </div>
    );
  }
  if (!videos.length) {
    return (
      <p role="status" className="mt-3 text-muted">
        {copy.empty}
      </p>
    );
  }

  return (
    <table className="mt-4 w-full text-start">
      <caption className="sr-only">{copy.heading}</caption>
      <thead className="bg-subtle text-sm text-muted">
        <tr>
          <th scope="col" className="p-3 text-start">
            {copy.video}
          </th>
          <th scope="col" className="p-3 text-end">
            {copy.count}
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {videos.map(({ id, title, viewCount }) => (
          <tr key={id}>
            <th
              scope="row"
              className="p-3 text-start font-semibold wrap-anywhere"
            >
              <bdi>{title}</bdi>
            </th>
            <td className="p-3 text-end font-bold tabular-nums">{viewCount}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
