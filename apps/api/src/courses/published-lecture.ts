export function publishedLecture(courseId: string, lectureId: string) {
  return {
    id: lectureId,
    isPublished: true,
    section: { courseId, course: { status: 'PUBLISHED' as const } },
  };
}
