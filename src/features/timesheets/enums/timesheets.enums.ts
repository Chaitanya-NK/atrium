/** Must match timesheet_status in SQL. */
export enum TimesheetStatus {
  Draft = 'draft',
  Submitted = 'submitted',
  Approved = 'approved',
  Returned = 'returned',
}

/** What a day of the week is, from ts_week_days. */
export enum DayKind {
  Work = 'work',
  Weekend = 'weekend',
  Holiday = 'holiday',
  Leave = 'leave',
  None = 'none',
}

/** A row of the grid: a project, or internal time. */
export enum RowKind {
  Project = 'project',
  Bucket = 'bucket',
}

/** The project Hours tab's ranges. */
export enum HoursRange {
  Week = 'week',
  Month = 'month',
  All = 'all',
}

/** The report's two tables. */
export enum ReportView {
  Projects = 'projects',
  People = 'people',
}
