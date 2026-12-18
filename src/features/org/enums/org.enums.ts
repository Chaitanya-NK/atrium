/** Where someone is today. Must match org_today in SQL. */
export enum TodayStatus {
  Working = 'working',
  Leave = 'leave',
  Holiday = 'holiday',
}

/** Who "My team" lists. The value is what ?scope= holds in the API. */
export enum TeamScope {
  Direct = 'direct',
  Everyone = 'everyone',
}

/** A booked leave that hasn't started yet. Must match leave_request_status in SQL. */
export enum NextLeaveStatus {
  Pending = 'pending',
  Approved = 'approved',
}
