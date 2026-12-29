import 'server-only';
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { awsClientConfig } from '@/config/aws';
import { env } from '@/config/env';
import { PRESIGNED_GET_TTL_SECONDS, PRESIGNED_UPLOAD_TTL_SECONDS } from './storage.constants';

const s3 = new S3Client(awsClientConfig());

export interface UploadTarget {
  url: string;
  fields: Record<string, string>;
}

export const storage = {
  /** A one-time permission for the browser to POST exactly one file to `key`. */
  createUpload(key: string, contentType: string, maxBytes: number): Promise<UploadTarget> {
    return createPresignedPost(s3, {
      Bucket: env.ATRIUM_S3_BUCKET,
      Key: key,
      Conditions: [
        ['content-length-range', 1, maxBytes],
        ['eq', '$Content-Type', contentType],
      ],
      Fields: { 'Content-Type': contentType },
      Expires: PRESIGNED_UPLOAD_TTL_SECONDS,
    });
  },

  /** Saves a file the server made itself, such as a letter's PDF. */
  async put(key: string, body: Uint8Array, contentType: string): Promise<void> {
    await s3.send(
      new PutObjectCommand({
        Bucket: env.ATRIUM_S3_BUCKET,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  },

  /** A temporary link to read a private file. */
  signedUrl(key: string): Promise<string> {
    return getSignedUrl(s3, new GetObjectCommand({ Bucket: env.ATRIUM_S3_BUCKET, Key: key }), {
      expiresIn: PRESIGNED_GET_TTL_SECONDS,
    });
  },

  /** A temporary link that downloads a private file under its own name. */
  signedDownloadUrl(key: string, fileName: string, inline: boolean): Promise<string> {
    const safe = fileName.replace(/["\\\r\n]/g, '_');
    return getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: env.ATRIUM_S3_BUCKET,
        Key: key,
        ResponseContentDisposition: `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(safe)}`,
      }),
      { expiresIn: PRESIGNED_GET_TTL_SECONDS },
    );
  },

  /** Deletes files (up to 1,000 per call). Returns the keys S3 could not delete. */
  async remove(keys: string[]): Promise<string[]> {
    if (keys.length === 0) return [];
    const result = await s3.send(
      new DeleteObjectsCommand({
        Bucket: env.ATRIUM_S3_BUCKET,
        Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
      }),
    );
    return (result.Errors ?? []).flatMap((error) => (error.Key ? [error.Key] : []));
  },

  /** Every file in the bucket older than `olderThan`, page by page. */
  async *listOlderThan(olderThan: Date): AsyncGenerator<string[]> {
    let token: string | undefined;
    do {
      const page = await s3.send(
        new ListObjectsV2Command({ Bucket: env.ATRIUM_S3_BUCKET, ContinuationToken: token }),
      );
      yield (page.Contents ?? []).flatMap((o) =>
        o.Key && o.LastModified && o.LastModified < olderThan ? [o.Key] : [],
      );
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
  },
};
