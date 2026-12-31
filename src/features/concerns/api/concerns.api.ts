import { httpClient } from '@/shared/lib/http-client';
import { CONCERN_ENDPOINTS } from '../constants/concerns.constants';
import { MineSchema } from '../schemas/concerns.schema';
import {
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
};
