import { httpClient } from '@/shared/lib/http-client';
import { CONCERN_ENDPOINTS } from '../constants/concerns.constants';
import {
  HandlerCaseSchema,
  InboxSchema,
  MineSchema,
  StatsSchema,
} from '../schemas/concerns.schema';
import {
  closeCaseAction,
  handlerFileUrlAction,
  handlerReplyAction,
  updateCaseAction,
  fileReadyAction,
  fileUrlAction,
  openCaseAction,
  replyCaseAction,
  reportConcernAction,
  startFileAction,
} from '../server/concerns.actions';

export const concernsApi = {
  mine: () => httpClient.get(CONCERN_ENDPOINTS.mine, {}, MineSchema),
  report: reportConcernAction,
  open: openCaseAction,
  reply: replyCaseAction,
  startFile: startFileAction,
  fileReady: fileReadyAction,
  fileUrl: fileUrlAction,
  inbox: (tab: string) => httpClient.get(CONCERN_ENDPOINTS.inbox, { tab }, InboxSchema),
  handlerCase: (id: string) =>
    httpClient.get(CONCERN_ENDPOINTS.handlerCase(id), {}, HandlerCaseSchema),
  stats: (year: number) => httpClient.get(CONCERN_ENDPOINTS.stats, { year }, StatsSchema),
  update: updateCaseAction,
  handlerReply: handlerReplyAction,
  close: closeCaseAction,
  handlerFileUrl: handlerFileUrlAction,
};
