import { lectureImageUploadSchema } from '@ma3afer/shared';
import { computeFileChecksumSha256 } from '@/lib/media/file-checksum';
import { uploadFileToBunnyStorage } from '@/lib/media/bunny-storage-upload';
import type { Ma3aferApiClient } from './client';
import { buildJsonRequestInit } from './json-request';

export const studentPath =
  '/student/courses/{courseId}/lectures/{lectureId}/questions';
export const teacherPath =
  '/teacher/courses/{courseId}/lectures/{lectureId}/questions';

export class LectureImageUploadError extends Error {}

export async function publishLectureMessage(
  api: Ma3aferApiClient,
  path: { courseId: string; lectureId: string },
  text: string,
  files: File[],
  questionId?: string,
) {
  const imageIds: string[] = [];
  try {
    for (const file of files) {
      const body = lectureImageUploadSchema.parse({
        mimeType: file.type,
        fileSizeBytes: file.size,
        checksumSha256: await computeFileChecksumSha256(file),
      });
      const { data, response } = questionId
        ? await api.POST(`${teacherPath}/{questionId}/answer/images`, {
            params: { path: { ...path, questionId } },
            body,
            ...buildJsonRequestInit(),
          })
        : await api.POST(`${studentPath}/images`, {
            params: { path },
            body,
            ...buildJsonRequestInit(),
          });
      if (!data) {
        if ([401, 403, 404, 409].includes(response.status)) return { response };
        throw new LectureImageUploadError();
      }
      const result = await uploadFileToBunnyStorage({
        file,
        authorization: data.upload,
        signal: AbortSignal.timeout(120_000),
      });
      if (!result.ok) throw new LectureImageUploadError();
      imageIds.push(data.id);
    }
  } catch {
    throw new LectureImageUploadError();
  }
  const body = { text, imageIds };
  const init = buildJsonRequestInit({
    timeoutMs: imageIds.length ? 40_000 : undefined,
  });
  return questionId
    ? api.POST(`${teacherPath}/{questionId}/answer`, {
        params: { path: { ...path, questionId } },
        body,
        ...init,
      })
    : api.POST(studentPath, { params: { path }, body, ...init });
}
