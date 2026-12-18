import { z } from 'zod';
import { NextLeaveStatus, TeamScope, TodayStatus } from '../enums/org.enums';

const TodaySchema = z.object({
  status: z.enum(TodayStatus),
  /** The holiday's name, on a holiday. */
  label: z.string().nullable(),
  /** The last day of their leave ('YYYY-MM-DD'), while on leave. */
  until: z.iso.date().nullable(),
});
export type Today = z.infer<typeof TodaySchema>;

export const OrgPersonSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  department: z.string(),
  location: z.string(),
  /** null at the top, or when their manager no longer works here. */
  managerId: z.uuid().nullable(),
  teamId: z.uuid().nullable(),
  teamName: z.string().nullable(),
  photoVersion: z.number().nullable(),
  onNotice: z.boolean(),
  today: TodaySchema,
});
export type OrgPerson = z.infer<typeof OrgPersonSchema>;

export const OrgChartSchema = z.object({ people: z.array(OrgPersonSchema) });
export type OrgChart = z.infer<typeof OrgChartSchema>;

export const MyTeamQuerySchema = z.object({
  scope: z.enum(TeamScope).default(TeamScope.Direct),
});
export type MyTeamQuery = z.infer<typeof MyTeamQuerySchema>;

const BalanceLeftSchema = z.object({
  code: z.string(),
  name: z.string(),
  color: z.string(),
  available: z.number(),
});
export type BalanceLeft = z.infer<typeof BalanceLeftSchema>;

const NextLeaveSchema = z.object({
  start: z.iso.date(),
  end: z.iso.date(),
  typeName: z.string(),
  color: z.string(),
  status: z.enum(NextLeaveStatus),
});
export type NextLeave = z.infer<typeof NextLeaveSchema>;

export const TeamMemberRowSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
  managerId: z.uuid().nullable(),
  managerName: z.string().nullable(),
  teamId: z.uuid().nullable(),
  teamName: z.string().nullable(),
  /** 1 = reports to you; 2 = reports to one of your reports; … */
  depth: z.number().int().min(1),
  onNotice: z.boolean(),
  today: TodaySchema,
  /** null: you may not see their balances (someone further down, for a manager). */
  balances: z.array(BalanceLeftSchema).nullable(),
  nextLeave: NextLeaveSchema.nullable(),
});
export type TeamMemberRow = z.infer<typeof TeamMemberRowSchema>;

export const MyTeamSchema = z.object({
  scope: z.enum(TeamScope),
  members: z.array(TeamMemberRowSchema),
  /** Leave requests waiting for the viewer's decision. */
  pendingApprovals: z.number().int(),
});
export type MyTeam = z.infer<typeof MyTeamSchema>;

// ---- What the database returns ----

const todayFromRow = (r: {
  today: TodayStatus;
  today_label: string | null;
  leave_until: string | null;
}) => ({
  status: r.today,
  label: r.today_label,
  until: r.leave_until,
});

const TodayRowFields = {
  today: z.enum(TodayStatus),
  today_label: z.string().nullable(),
  leave_until: z.iso.date().nullable(),
};

export const OrgPersonRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    department: z.string(),
    location: z.string(),
    manager_id: z.uuid().nullable(),
    team_id: z.uuid().nullable(),
    team_name: z.string().nullable(),
    photo_version: z.number().nullable(),
    on_notice: z.boolean(),
    ...TodayRowFields,
  })
  .transform((r): OrgPerson => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    department: r.department,
    location: r.location,
    managerId: r.manager_id,
    teamId: r.team_id,
    teamName: r.team_name,
    photoVersion: r.photo_version,
    onNotice: r.on_notice,
    today: todayFromRow(r),
  }));

export const MyTeamDbRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
    manager_id: z.uuid().nullable(),
    manager_name: z.string().nullable(),
    team_id: z.uuid().nullable(),
    team_name: z.string().nullable(),
    depth: z.number().int(),
    on_notice: z.boolean(),
    ...TodayRowFields,
    balances: z
      .array(
        z.object({
          code: z.string(),
          name: z.string(),
          color: z.string(),
          available: z.coerce.number(),
        }),
      )
      .nullable(),
    next_leave: z
      .object({
        start: z.iso.date(),
        end: z.iso.date(),
        type_name: z.string(),
        color: z.string(),
        status: z.enum(NextLeaveStatus),
      })
      .nullable(),
  })
  .transform((r): TeamMemberRow => ({
    id: r.employee_id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
    managerId: r.manager_id,
    managerName: r.manager_name,
    teamId: r.team_id,
    teamName: r.team_name,
    depth: r.depth,
    onNotice: r.on_notice,
    today: todayFromRow(r),
    balances: r.balances,
    nextLeave: r.next_leave
      ? {
          start: r.next_leave.start,
          end: r.next_leave.end,
          typeName: r.next_leave.type_name,
          color: r.next_leave.color,
          status: r.next_leave.status,
        }
      : null,
  }));
