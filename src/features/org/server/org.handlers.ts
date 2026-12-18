import 'server-only';
import { createHandler } from '@/server/http/handler';
import { MyTeamQuerySchema } from '../schemas/org.schema';
import { orgRepository } from './org.repository';

export const getOrgChartHandler = createHandler({
  run: ({ session }) => orgRepository.getChart(session.userId),
});

export const getMyTeamHandler = createHandler({
  query: MyTeamQuerySchema,
  run: ({ session, query }) => orgRepository.getMyTeam(session.userId, query),
});
