import 'server-only';
import { emailInvite, inviteDetailsByHash, newInviteToken, sendInvite } from '@/server/auth/invite';
import { callFn } from '@/server/db/call';
import { INVITE_TTL_DAYS } from '@/shared/constants/auth.constants';
import {
  CreatedEmployeeRowSchema,
  EmployeeRowSchema,
  FormOptionsRowSchema,
  StageCountRowSchema,
  type CreateEmployeeValues,
  type EmployeeFormOptions,
  type EmployeeList,
  type EmployeeListQuery,
  type InviteOutcome,
} from '../schemas/employees.schema';
import { countsByStage } from '../utils/employees.utils';

export const employeesRepository = {
  async list(actorId: string, query: EmployeeListQuery): Promise<EmployeeList> {
    const [counts, rows] = await Promise.all([
      callFn('hr_count_employees', [actorId], StageCountRowSchema),
      callFn(
        'hr_list_employees',
        [
          actorId,
          query.stage,
          query.search ?? null,
          query.departmentId ?? null,
          query.locationId ?? null,
        ],
        EmployeeRowSchema,
      ),
    ]);
    return { counts: countsByStage(counts), rows };
  },

  async formOptions(actorId: string): Promise<EmployeeFormOptions> {
    const [row] = await callFn('hr_employee_form_options', [actorId], FormOptionsRowSchema);
    if (!row) throw new Error('hr_employee_form_options returned no row');
    return row;
  },

  /** Adds the person; with sendInvite, the invite is saved in the same transaction and emailed. */
  async create(
    actorId: string,
    input: CreateEmployeeValues,
  ): Promise<{ employeeId: string; invite: InviteOutcome }> {
    const link = input.sendInvite ? newInviteToken() : null;
    const [row] = await callFn(
      'hr_create_employee',
      [
        actorId,
        input.name,
        input.email,
        input.title,
        input.departmentId,
        input.locationId,
        input.managerId || null,
        input.joinDate,
        input.empCode,
        input.roles,
        link?.hash ?? null,
        INVITE_TTL_DAYS,
      ],
      CreatedEmployeeRowSchema,
    );
    if (!row) throw new Error('hr_create_employee returned no row');
    if (!link) return { employeeId: row.employee_id, invite: 'not_sent' };

    const details = await inviteDetailsByHash(link.hash);
    const emailed = details ? await emailInvite(details, link.token) : false;
    return { employeeId: row.employee_id, invite: emailed ? 'sent' : 'email_failed' };
  },

  sendInvite(actorId: string, employeeId: string): Promise<{ emailed: boolean }> {
    return sendInvite(actorId, employeeId);
  },
};
