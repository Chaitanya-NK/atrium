import { afterAll, describe, expect, it } from 'vitest';
import { closeAll, employeeIdOf, inRollback, owner } from './db.helpers';

afterAll(closeAll);

describe('job_claim_stale_uploads', () => {
  it('claims only abandoned uploads, never fresh or posted ones', async () => {
    const me = await employeeIdOf('LUM031');

    const claimed = await inRollback(owner, async (tx) => {
      await tx`
        insert into uploads (owner_id, storage_key, content_type, status, created_at) values
          (${me}, 'test/old-pending.jpg',  'image/jpeg', 'pending',  now() - interval '2 days'),
          (${me}, 'test/new-pending.jpg',  'image/jpeg', 'pending',  now()),
          (${me}, 'test/old-attached.jpg', 'image/jpeg', 'attached', now() - interval '2 days')`;
      return tx<{ storage_key: string }[]>`
        select storage_key from job_claim_stale_uploads('24 hours', 100)
        where storage_key like 'test/%'`;
    });

    expect(claimed.map((r) => r.storage_key)).toEqual(['test/old-pending.jpg']);
  });
});
