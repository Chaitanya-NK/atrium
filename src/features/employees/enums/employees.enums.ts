/** The Employees page tabs. Must match hr_employee_stage in SQL. */
export enum EmployeeStage {
  Active = 'active',
  Invited = 'invited',
  Leaving = 'leaving',
  Exited = 'exited',
}

/** Where an invited person's link stands. */
export enum InviteState {
  /** Sent and still usable. */
  Pending = 'pending',
  Expired = 'expired',
  /** Added without sending, or every link was switched off. */
  NotSent = 'not_sent',
}
