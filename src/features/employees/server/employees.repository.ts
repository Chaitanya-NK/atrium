import 'server-only';
import { emailInvite, inviteDetailsByHash, newInviteToken, sendInvite } from '@/server/auth/invite';
import { callFn, execFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { INVITE_TTL_DAYS } from '@/shared/constants/auth.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  CreatedEmployeeRowSchema,
  EmployeeDetailRowSchema,
  EmployeeHistoryRowSchema,
  EmployeeRowSchema,
  FormOptionsRowSchema,
  OffboardedRowSchema,
  StageCountRowSchema,
  UpdatedJobRowSchema,
  type CreateEmployeeValues,
  type EmployeeDetail,
  type EmployeeHistory,
  type EmployeeFormOptions,
  type EmployeeList,
  type EmployeeListQuery,
  type InviteOutcome,
  type OffboardValues,
  type UpdateJobValues,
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

  /** null when there's nobody with that id: the route answers 404. */
  async get(actorId: string, employeeId: string): Promise<EmployeeDetail | null> {
    const [row] = await callFn('hr_get_employee', [actorId, employeeId], EmployeeDetailRowSchema);
    return row ?? null;
  },

  async history(actorId: string, employeeId: string): Promise<EmployeeHistory> {
    const rows = await callFn(
      'hr_list_employee_history',
      [actorId, employeeId],
      EmployeeHistoryRowSchema,
    );
    return { total: rows[0]?.total ?? 0, entries: rows.map((row) => row.entry) };
  },

  /** Saves the job details. Returns how many fields really changed (0: nothing to save). */
  async updateJob(actorId: string, input: UpdateJobValues): Promise<{ changed: number }> {
    const [row] = await callFn(
      'hr_update_job',
      [
        actorId,
        input.employeeId,
        input.title,
        input.departmentId,
        input.locationId,
        input.managerId || null,
        input.joinDate,
        input.empCode,
        input.birthDate || null,
      ],
      UpdatedJobRowSchema,
    );
    if (!row) throw new Error('hr_update_job returned no row');
    return row;
  },

  /**
   * Schedules (or changes) an exit. exited: true when the last day had already passed, so the
   * exit happened at once.
   */
  async offboard(actorId: string, input: OffboardValues): Promise<{ exited: boolean }> {
    const [row] = await callFn(
      'hr_schedule_offboarding',
      [
        actorId,
        input.employeeId,
        input.lastDay,
        input.reason,
        input.reportsTo || null,
        input.note || null,
        todayIn(APP_TIME_ZONE),
      ],
      OffboardedRowSchema,
    );
    if (!row) throw new Error('hr_schedule_offboarding returned no row');
    return row;
  },

  cancelOffboarding(actorId: string, employeeId: string): Promise<void> {
    return execFn('hr_cancel_offboarding', [actorId, employeeId]);
  },

  sendInvite(actorId: string, employeeId: string): Promise<{ emailed: boolean }> {
    return sendInvite(actorId, employeeId);
  },
};
