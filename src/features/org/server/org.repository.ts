import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import { TeamScope } from '../enums/org.enums';
import {
  MyTeamDbRowSchema,
  OrgPersonRowSchema,
  type MyTeam,
  type MyTeamQuery,
  type OrgChart,
} from '../schemas/org.schema';

export const orgRepository = {
  /** Everyone who works here today, with their manager: the client builds the tree. */
  async getChart(actorId: string): Promise<OrgChart> {
    const people = await callFn(
      'org_list_chart',
      [actorId, todayIn(APP_TIME_ZONE)],
      OrgPersonRowSchema,
    );
    return { people };
  },

  async getMyTeam(actorId: string, query: MyTeamQuery): Promise<MyTeam> {
    const [members, approvals] = await Promise.all([
      callFn(
        'org_my_team',
        [actorId, todayIn(APP_TIME_ZONE), query.scope === TeamScope.Everyone],
        MyTeamDbRowSchema,
      ),
      // Only the count is needed here; the approvals page has the details.
      callFn('leave_list_approvals', [actorId], z.unknown()),
    ]);
    return { scope: query.scope, members, pendingApprovals: approvals.length };
  },
};
