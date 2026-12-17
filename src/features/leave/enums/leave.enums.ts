/** Mirrors the Postgres enum leave_request_status. */
export enum LeaveRequestStatus {
  Pending = 'pending',
  Approved = 'approved',
  Rejected = 'rejected',
  Cancelled = 'cancelled',
}

/** How someone on the team calendar relates to the viewer. Matches leave_team_calendar. */
export enum TeamRelation {
  Me = 'me',
  Manager = 'manager',
  Teammate = 'teammate',
  Report = 'report',
  /** Someone in a department picked by HR, with no closer tie. */
  Member = 'member',
}
