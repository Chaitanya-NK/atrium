import 'server-only';
import { callFn, execFn, jsonArg } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import { RECENT_WEEKS } from '../constants/timesheets.constants';
import {
  ApprovalRowSchema,
  MissingRowSchema,
  MyWeekRowSchema,
  TotalRowSchema,
  WeekRowSchema,
  type DecideTimesheetInput,
  type MissingWeek,
  type MyWeek,
  type SaveWeekInput,
  type SubmitWeekInput,
  type TimesheetApproval,
  type Week,
} from '../schemas/timesheets.schema';

export const timesheetsRepository = {
  /** null: not an employee, or not a Monday (the route answers 404). */
  async week(actorId: string, weekStart: string): Promise<Week | null> {
    const [week] = await callFn('ts_week_get', [actorId, weekStart], WeekRowSchema);
    return week ?? null;
  },

  myWeeks(actorId: string): Promise<MyWeek[]> {
    return callFn('ts_my_weeks', [actorId, RECENT_WEEKS], MyWeekRowSchema);
  },

  approvals(actorId: string): Promise<TimesheetApproval[]> {
    return callFn('ts_list_approvals', [actorId], ApprovalRowSchema);
  },

  missing(actorId: string, weekStart: string): Promise<MissingWeek[]> {
    return callFn('ts_list_missing', [actorId, weekStart], MissingRowSchema);
  },

  async save(actorId: string, input: SaveWeekInput): Promise<{ total: number }> {
    const entries = input.entries.map((e) => ({
      project_id: e.projectId ?? null,
      bucket_id: e.bucketId ?? null,
      day: e.day,
      hours: e.hours,
    }));
    const [row] = await callFn(
      'ts_week_save',
      [actorId, input.weekStart, jsonArg(entries), todayIn(APP_TIME_ZONE)],
      TotalRowSchema,
    );
    return { total: row?.total ?? 0 };
  },

  async submit(actorId: string, input: SubmitWeekInput): Promise<{ total: number }> {
    const [row] = await callFn('ts_week_submit', [actorId, input.weekStart], TotalRowSchema);
    return { total: row?.total ?? 0 };
  },

  decide(actorId: string, input: DecideTimesheetInput): Promise<void> {
    return execFn('ts_decide', [
      actorId,
      input.timesheetId,
      input.decision === 'approve',
      input.note ?? null,
    ]);
  },
};
