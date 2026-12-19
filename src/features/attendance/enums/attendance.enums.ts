/** Where someone worked. Must match work_mode in SQL. */
export enum WorkMode {
  Office = 'office',
  Remote = 'remote',
}

/** What a day was. Must match att_month in SQL. */
export enum DayKind {
  Worked = 'worked',
  Open = 'open',
  Missing = 'missing',
  Holiday = 'holiday',
  Leave = 'leave',
  Weekend = 'weekend',
  Absent = 'absent',
  Today = 'today',
  Upcoming = 'upcoming',
  None = 'none',
}

/** Must match attendance_fix_status in SQL (cancelled ones are never shown). */
export enum FixStatus {
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected',
}

/** Team attendance's two views; the value is what ?view= holds. */
export enum TeamView {
  Today = 'today',
  Month = 'month',
}
