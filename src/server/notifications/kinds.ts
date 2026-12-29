/** Must match notification_kind in SQL. Emails name one so each person's choices apply. */
export type NotificationKindName =
  | 'approval'
  | 'request'
  | 'helpdesk'
  | 'reminder'
  | 'people'
  | 'onboarding'
  | 'leaving'
  | 'company'
  | 'security';
