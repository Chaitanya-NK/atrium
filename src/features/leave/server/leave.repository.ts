import 'server-only';
import { callFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { monthRange, todayIn } from '@/shared/utils/date.utils';
import { UPCOMING_HOLIDAYS_LIMIT } from '../constants/leave.constants';
import {
  type ApplyLeaveInput,
  ApplyLeaveResultSchema,
  BalanceRowSchema,
  HolidayRowSchema,
  LeaveTypeRowSchema,
  RequestRowSchema,
  type LeaveOverview,
  Approval,
  ApprovalRowSchema,
  DecideLeaveInput,
  DecideResultSchema,
} from '../schemas/leave.schema';
import {
  CalendarHolidayRowSchema,
  DepartmentRowSchema,
  TeamMemberRowSchema,
  type TeamCalendar,
  type TeamCalendarQuery,
} from '../schemas/team-calendar.schema';

const MYSELF = null;

export const leaveRepository = {
  /** Who's off this month: the viewer's team (or a department), their holidays, and filters. */
  async getTeamCalendar(actorId: string, query: TeamCalendarQuery): Promise<TeamCalendar> {
    const { from, to } = monthRange(query.month);
    const [members, entries, departments] = await Promise.all([
      callFn(
        'leave_team_calendar',
        [actorId, from, to, query.departmentId ?? null],
        TeamMemberRowSchema,
      ),
      callFn('holiday_list_calendar', [actorId, from, to], CalendarHolidayRowSchema),
      callFn('leave_calendar_departments', [actorId], DepartmentRowSchema),
    ]);
    return {
      month: query.month,
      members,
      // The same function also lists the viewer's own leave: only holidays belong here.
      holidays: entries
        .filter((e) => e.kind === 'holiday')
        .map((e) => ({ date: e.start_date, name: e.title })),
      departments,
    };
  },

  async getOverview(actorId: string, year: number): Promise<LeaveOverview> {
    const [balances, requests, holidays, types] = await Promise.all([
      callFn('leave_get_balances', [actorId, MYSELF, year], BalanceRowSchema),
      callFn('leave_list_requests', [actorId, MYSELF, year], RequestRowSchema),
      callFn(
        'holiday_list_upcoming',
        [actorId, todayIn(APP_TIME_ZONE), UPCOMING_HOLIDAYS_LIMIT],
        HolidayRowSchema,
      ),
      callFn('leave_list_types', [actorId], LeaveTypeRowSchema),
    ]);

    return {
      balances: balances.map((b) => ({
        typeId: b.leave_type_id,
        code: b.code,
        name: b.name,
        color: b.color,
        accrued: b.accrued,
        used: b.used,
        pending: b.pending,
        available: b.accrued - b.used - b.pending,
      })),
      requests: requests.map((r) => ({
        id: r.request_id,
        typeName: r.type_name,
        typeColor: r.type_color,
        startDate: r.start_date,
        endDate: r.end_date,
        days: r.days,
        reason: r.reason,
        status: r.status,
        approverName: r.approver_name,
        decisionNote: r.decision_note,
      })),
      holidays: holidays.map((h) => ({ date: h.date, name: h.name, isOptional: h.is_optional })),
      types: types.map((lt) => ({
        id: lt.leave_type_id,
        name: lt.name,
        color: lt.color,
        isPaid: lt.is_paid,
      })),
    };
  },

  async apply(
    actorId: string,
    input: ApplyLeaveInput,
  ): Promise<{ requestId: string; days: number }> {
    const [row] = await callFn(
      'leave_apply',
      [
        actorId,
        input.leaveTypeId,
        input.startDate,
        input.endDate,
        input.reason,
        todayIn(APP_TIME_ZONE),
      ],
      ApplyLeaveResultSchema,
    );
    if (!row) throw new Error('leave_apply returned no row');
    return { requestId: row.request_id, days: row.days };
  },

  async listApprovals(actorId: string): Promise<Approval[]> {
    const rows = await callFn('leave_list_approvals', [actorId], ApprovalRowSchema);
    return rows.map((r) => ({
      id: r.request_id,
      employeeId: r.employee_id,
      employeeName: r.employee_name,
      employeeTitle: r.employee_title,
      typeName: r.type_name,
      typeColor: r.type_color,
      startDate: r.start_date,
      endDate: r.end_date,
      days: r.days,
      reason: r.reason,
      requestedAt: r.requested_at,
      balance: r.balance,
    }));
  },

  async decide(actorId: string, input: DecideLeaveInput): Promise<{ status: string }> {
    const [row] = await callFn(
      'leave_decide',
      [actorId, input.requestId, input.decision === 'approve', input.note ?? null],
      DecideResultSchema,
    );
    if (!row) throw new Error('leave_decide returned no row');
    return { status: row.status };
  },
};
