import 'server-only';
import { callFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import { OutTodayRowSchema, SummaryRowSchema, type HomeSummary } from '../schemas/home.schema';

export const homeRepository = {
  async getSummary(actorId: string): Promise<HomeSummary | null> {
    const today = todayIn(APP_TIME_ZONE);
    const [[row], outToday] = await Promise.all([
      callFn('home_get_summary', [actorId, today], SummaryRowSchema),
      callFn('home_list_out_today', [actorId, today], OutTodayRowSchema),
    ]);
    if (!row) return null;

    return {
      firstName: row.first_name,
      leaveAvailable: row.leave_available,
      myPending: row.my_pending,
      approvalsWaiting: row.approvals_waiting,
      canApprove: row.can_approve,
      nextHoliday:
        row.next_holiday_date && row.next_holiday_name
          ? { date: row.next_holiday_date, name: row.next_holiday_name }
          : null,
      nextLeave:
        row.next_leave_start && row.next_leave_end && row.next_leave_type
          ? { start: row.next_leave_start, end: row.next_leave_end, type: row.next_leave_type }
          : null,
      outToday: outToday.map((p) => ({
        id: p.employee_id,
        name: p.name,
        title: p.title,
        until: p.until_date,
      })),
    };
  },
};
