import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { storage } from '@/server/storage/s3';
import { ORPHAN_MIN_AGE_HOURS, STALE_UPLOAD_AFTER, UPLOAD_CLEANUP_BATCH } from './jobs.constants';

const HOUR_MS = 60 * 60 * 1000;

const CountRow = z.object({ stale: z.number().int() });
const ClaimedRow = z.object({ id: z.uuid(), storage_key: z.string() });
const DeletedRow = z.object({ deleted: z.number().int() });
const KeyRow = z.object({ storage_key: z.string() });

export interface UploadsCleanupOptions {
  /** Report what would happen, change nothing. */
  dryRun?: boolean;
  /** Override the sweep's safety margin (only for testing). */
  orphanMinAgeHours?: number;
}

export interface UploadsCleanupSummary {
  dryRun: boolean;
  staleUploads: number;
  staleDeleted: number;
  staleFailed: number;
  orphanFiles: number;
  orphansDeleted: number;
}

export async function runUploadsCleanup({
  dryRun = false,
  orphanMinAgeHours = ORPHAN_MIN_AGE_HOURS,
}: UploadsCleanupOptions = {}): Promise<UploadsCleanupSummary> {
  const summary: UploadsCleanupSummary = {
    dryRun,
    staleUploads: 0,
    staleDeleted: 0,
    staleFailed: 0,
    orphanFiles: 0,
    orphansDeleted: 0,
  };

  // 1. Stale pending uploads: claim → delete files → delete rows.
  if (dryRun) {
    const [row] = await callFn('job_count_stale_uploads', [STALE_UPLOAD_AFTER], CountRow);
    summary.staleUploads = row?.stale ?? 0;
  } else {
    const claimed = await callFn(
      'job_claim_stale_uploads',
      [STALE_UPLOAD_AFTER, UPLOAD_CLEANUP_BATCH],
      ClaimedRow,
    );
    summary.staleUploads = claimed.length;
    const failed = new Set(await storage.remove(claimed.map((c) => c.storage_key)));
    const done = claimed.filter((c) => !failed.has(c.storage_key)).map((c) => c.id);
    const [row] = await callFn('job_delete_uploads', [done], DeletedRow);
    summary.staleDeleted = row?.deleted ?? 0;
    summary.staleFailed = failed.size;
  }

  // 2. Sweep: files in the bucket that no uploads row knows about.
  const cutoff = new Date(Date.now() - orphanMinAgeHours * HOUR_MS);
  for await (const keys of storage.listOlderThan(cutoff)) {
    if (keys.length === 0) continue;
    const unknown = (await callFn('job_unknown_storage_keys', [keys], KeyRow)).map(
      (r) => r.storage_key,
    );
    summary.orphanFiles += unknown.length;
    if (!dryRun && unknown.length > 0) {
      const failed = await storage.remove(unknown);
      summary.orphansDeleted += unknown.length - failed.length;
    }
  }

  return summary;
}
