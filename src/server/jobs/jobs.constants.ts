/** A pending upload older than this was abandoned (picked but never posted). */
export const STALE_UPLOAD_AFTER = '24 hours';
/** How many stale uploads one run claims at most. */
export const UPLOAD_CLEANUP_BATCH = 500;
/** Unknown files must be at least this old before the sweep deletes them. */
export const ORPHAN_MIN_AGE_HOURS = 24;
