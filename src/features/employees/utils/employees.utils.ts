import { EMPLOYEE_STAGES } from '../constants/employees.constants';
import { EmployeeStage, InviteState } from '../enums/employees.enums';
import type { Employee } from '../schemas/employees.schema';

/** Every tab gets a number, 0 when the database had no row for it. */
export function countsByStage(
  rows: readonly { stage: EmployeeStage; total: number }[],
): Record<EmployeeStage, number> {
  const counts = Object.fromEntries(EMPLOYEE_STAGES.map((stage) => [stage, 0])) as Record<
    EmployeeStage,
    number
  >;
  for (const row of rows) counts[row.stage] = row.total;
  return counts;
}

/** Where an invited person's latest link stands at this moment. */
export function inviteState(
  person: Pick<Employee, 'inviteSentAt' | 'inviteExpiresAt'>,
  now: Date,
): InviteState {
  if (!person.inviteSentAt || !person.inviteExpiresAt) return InviteState.NotSent;
  return new Date(person.inviteExpiresAt) > now ? InviteState.Pending : InviteState.Expired;
}
