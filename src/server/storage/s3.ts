import 'server-only';
import { DeleteObjectsCommand, GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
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

  /** A temporary link to read a private file. */
  signedUrl(key: string): Promise<string> {
    return getSignedUrl(s3, new GetObjectCommand({ Bucket: env.ATRIUM_S3_BUCKET, Key: key }), {
      expiresIn: PRESIGNED_GET_TTL_SECONDS,
    });
  },

  async remove(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await s3.send(
      new DeleteObjectsCommand({
        Bucket: env.ATRIUM_S3_BUCKET,
        Delete: { Objects: keys.map((Key) => ({ Key })) },
      }),
    );
  },
};
