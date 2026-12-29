/** Must match notification_kind in SQL. */
export enum NotificationKind {
  Approval = 'approval',
  Request = 'request',
  Helpdesk = 'helpdesk',
  Reminder = 'reminder',
  People = 'people',
  Onboarding = 'onboarding',
  Leaving = 'leaving',
  Company = 'company',
  Security = 'security',
}

/** The page's filters beyond a single kind. */
export enum NotificationFilter {
  All = 'all',
  Unread = 'unread',
  Needs = 'needs',
}
