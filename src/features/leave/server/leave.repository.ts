import 'server-only';
import { callFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import { UPCOMING_HOLIDAYS_LIMIT } from '../constants/leave.constants';
import {
  type ApplyLeaveInput,
  ApplyLeaveResultSchema,
  BalanceRowSchema,
  HolidayRowSchema,
  LeaveTypeRowSchema,
  RequestRowSchema,
  type LeaveOverview,
} from '../schemas/leave.schema';

const MYSELF = null;

export const leaveRepository = {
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
};
