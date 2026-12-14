import 'server-only';
import { callFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import { UPCOMING_HOLIDAYS_LIMIT } from '../constants/leave.constants';
import {
  BalanceRowSchema,
  HolidayRowSchema,
  RequestRowSchema,
  type LeaveOverview,
} from '../schemas/leave.schema';

const MYSELF = null;

export const leaveRepository = {
  async getOverview(actorId: string, year: number): Promise<LeaveOverview> {
    const [balances, requests, holidays] = await Promise.all([
      callFn('leave_get_balances', [actorId, MYSELF, year], BalanceRowSchema),
      callFn('leave_list_requests', [actorId, MYSELF, year], RequestRowSchema),
      callFn(
        'holiday_list_upcoming',
        [actorId, todayIn(APP_TIME_ZONE), UPCOMING_HOLIDAYS_LIMIT],
        HolidayRowSchema,
      ),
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
    };
  },
};
