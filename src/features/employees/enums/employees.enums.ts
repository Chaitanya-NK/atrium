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

/** What the History tab can show. Must match the list in hr_list_employee_history. */
export enum EmployeeHistoryAction {
  Created = 'employee.created',
  InviteSent = 'employee.invite_sent',
  JobUpdated = 'employee.job_updated',
  OffboardingScheduled = 'employee.offboarding_scheduled',
  OffboardingChanged = 'employee.offboarding_changed',
  OffboardingCancelled = 'employee.offboarding_cancelled',
  Exited = 'employee.exited',
  RolesChanged = 'roles.changed',
  InviteAccepted = 'auth.invite_accepted',
}

/** Fields a change can name: job details (hr_update_job), offboarding (hr_schedule_offboarding) and teams (team_move). */
export enum HistoryField {
  Title = 'title',
  Department = 'department',
  Location = 'location',
  Manager = 'manager',
  JoinDate = 'join_date',
  EmpCode = 'emp_code',
  BirthDate = 'birth_date',
  LastWorkingDay = 'last_working_day',
  ExitReason = 'exit_reason',
  ReportsTo = 'reports_to',
  /** Moved between teams (team_move). */
  Team = 'team',
}

/** Where an invited person's link stands. */
export enum InviteState {
  /** Sent and still usable. */
  Pending = 'pending',
  Expired = 'expired',
  /** Added without sending, or every link was switched off. */
  NotSent = 'not_sent',
}
