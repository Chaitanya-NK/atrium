-- 'expired' = claimed by the cleanup job: can never be attached to a post again.
alter type upload_status add value 'expired';