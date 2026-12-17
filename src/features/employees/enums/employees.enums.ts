/** The Employees page tabs. Must match hr_employee_stage in SQL. */
export enum EmployeeStage {
  Active = 'active',
  Invited = 'invited',
  Leaving = 'leaving',
  Exited = 'exited',
}

/** Why someone left. Must match the exit_reason type in SQL. */
export enum ExitReason {
  Resigned = 'resigned',
  EndOfContract = 'end_of_contract',
  LetGo = 'let_go',
  Other = 'other',
}

/** Where an invited person's link stands. */
export enum InviteState {
  /** Sent and still usable. */
  Pending = 'pending',
  Expired = 'expired',
  /** Added without sending, or every link was switched off. */
  NotSent = 'not_sent',
}
