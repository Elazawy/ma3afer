/**
 * Computes the standard Base64-encoded SHA-256 digest of a browser `File`/`Blob`
 * as required by Bunny Storage S3 `x-amz-checksum-sha256` presigned `PUT` uploads.
 */
export async function computeFileChecksumSha256(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await file.arrayBuffer(),
  );
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}
