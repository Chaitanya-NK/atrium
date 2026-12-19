import 'server-only';
import { z } from 'zod';
import { callFn, execFn } from '@/server/db/call';
import {
  ClockInRowSchema,
  ClockOutRowSchema,
  FixApprovalRowSchema,
  FixIdRowSchema,
  MonthDayRowSchema,
  MyFixRowSchema,
  ReportDbRowSchema,
  TeamMonthRowSchema,
  TeamTodayRowSchema,
  TodayRowSchema,
  type AttendanceReport,
  type ReportQuery,
  type TeamMonth,
  type TeamTodayMember,
  type AttendanceMonth,
  type AttendanceToday,
  type ClockInInput,
  type DecideFixInput,
  type FixApproval,
  type FixRequestValues,
  type MyFix,
} from '../schemas/attendance.schema';

async function single<T>(rows: Promise<T[]>, fn: string): Promise<T> {
  const [row] = await rows;
  if (!row) throw new Error(`${fn} returned no row`);
  return row;
}

export const attendanceRepository = {
  /** null: this account doesn't belong to someone who works here now (the route answers 404). */
  async getToday(actorId: string): Promise<AttendanceToday | null> {
    const [row] = await callFn('att_get_today', [actorId], TodayRowSchema);
    return row ?? null;
  },

  /** Your own month ('YYYY-MM'). */
  async getMonth(actorId: string, month: string): Promise<AttendanceMonth> {
    const days = await callFn('att_month', [actorId, null, `${month}-01`], MonthDayRowSchema);
    return { month, days };
  },

  async clockIn(actorId: string, input: ClockInInput): Promise<{ clockIn: string }> {
    const row = await single(
      callFn('att_clock_in', [actorId, input.mode], ClockInRowSchema),
      'att_clock_in',
    );
    return { clockIn: row.clock_in };
  },

  async clockOut(actorId: string): Promise<{ clockOut: string }> {
    const row = await single(
      callFn('att_clock_out', [actorId], ClockOutRowSchema),
      'att_clock_out',
    );
    return { clockOut: row.clock_out };
  },

  async requestFix(actorId: string, input: FixRequestValues): Promise<{ fixId: string }> {
    const row = await single(
      callFn(
        'att_request_fix',
        [actorId, input.day, input.clockIn, input.clockOut, input.mode, input.reason],
        FixIdRowSchema,
      ),
      'att_request_fix',
    );
    return { fixId: row.fix_id };
  },

  cancelFix(actorId: string, fixId: string): Promise<void> {
    return execFn('att_cancel_fix', [actorId, fixId]);
  },

  listMyFixes(actorId: string): Promise<MyFix[]> {
    return callFn('att_list_my_fixes', [actorId], MyFixRowSchema);
  },

  listApprovals(actorId: string): Promise<FixApproval[]> {
    return callFn('att_list_fix_approvals', [actorId], FixApprovalRowSchema);
  },

  decideFix(actorId: string, input: DecideFixInput): Promise<void> {
    return execFn('att_decide_fix', [
      actorId,
      input.fixId,
      input.decision === 'approve',
      input.note ?? null,
    ]);
  },

  teamToday(actorId: string): Promise<TeamTodayMember[]> {
    return callFn('att_team_today', [actorId], TeamTodayRowSchema);
  },

  async teamMonth(actorId: string, month: string): Promise<TeamMonth> {
    const rows = await callFn('att_team_month', [actorId, `${month}-01`], TeamMonthRowSchema);
    // One row per person per day, in name order: group them back into people.
    const people = new Map<string, TeamMonth['people'][number]>();
    for (const r of rows) {
      const person = people.get(r.employee_id) ?? { id: r.employee_id, name: r.name, days: [] };
      person.days.push({ day: r.day, kind: r.kind, mode: r.mode, label: r.label });
      people.set(r.employee_id, person);
    }
    return { month, people: [...people.values()] };
  },

  async report(actorId: string, query: ReportQuery): Promise<AttendanceReport> {
    const [rows, departments] = await Promise.all([
      callFn(
        'att_report',
        [actorId, `${query.month}-01`, query.department || null],
        ReportDbRowSchema,
      ),
      callFn('att_report_departments', [actorId], z.object({ id: z.uuid(), name: z.string() })),
    ]);
    return { month: query.month, rows, departments };
  },
};
