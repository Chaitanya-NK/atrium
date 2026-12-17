import { z } from 'zod';
import { MONTH_PATTERN } from '@/shared/utils/date.utils';
import { LeaveRequestStatus, TeamRelation } from '../enums/leave.enums';

export const TeamCalendarQuerySchema = z.object({
  /** 'YYYY-MM' */
  month: z.string().regex(MONTH_PATTERN),
  /** HR and the CEO only: a whole department instead of the viewer's team. */
  departmentId: z.uuid().optional(),
});
export type TeamCalendarQuery = z.infer<typeof TeamCalendarQuerySchema>;

const TeamLeaveSchema = z.object({
  id: z.uuid(),
  start: z.iso.date(),
  end: z.iso.date(),
  status: z.enum([LeaveRequestStatus.Approved, LeaveRequestStatus.Pending]),
  type: z.string(),
  typeName: z.string(),
  color: z.string(),
  days: z.number(),
});
export type TeamLeave = z.infer<typeof TeamLeaveSchema>;

export const TeamMemberSchema = z.object({
  employeeId: z.uuid(),
  name: z.string(),
  title: z.string(),
  relation: z.enum(TeamRelation),
  leaves: z.array(TeamLeaveSchema),
});
export type TeamMember = z.infer<typeof TeamMemberSchema>;

export const TeamCalendarSchema = z.object({
  month: z.string(),
  members: z.array(TeamMemberSchema),
  holidays: z.array(z.object({ date: z.iso.date(), name: z.string() })),
  /** Empty for people who can only see their own team. */
  departments: z.array(z.object({ id: z.uuid(), name: z.string() })),
});
export type TeamCalendar = z.infer<typeof TeamCalendarSchema>;

// ---- What the database returns ----

export const TeamMemberRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    relation: z.enum(TeamRelation),
    leaves: z.array(
      z.object({
        id: z.uuid(),
        start: z.iso.date(),
        end: z.iso.date(),
        status: z.enum([LeaveRequestStatus.Approved, LeaveRequestStatus.Pending]),
        type: z.string(),
        type_name: z.string(),
        color: z.string(),
        days: z.coerce.number(),
      }),
    ),
  })
  .transform((r): TeamMember => ({
    employeeId: r.employee_id,
    name: r.name,
    title: r.title,
    relation: r.relation,
    leaves: r.leaves.map((l) => ({
      id: l.id,
      start: l.start,
      end: l.end,
      status: l.status,
      type: l.type,
      typeName: l.type_name,
      color: l.color,
      days: l.days,
    })),
  }));

export const CalendarHolidayRowSchema = z.object({
  kind: z.string(),
  title: z.string(),
  start_date: z.iso.date(),
});

export const DepartmentRowSchema = z.object({ id: z.uuid(), name: z.string() });
