import { httpClient } from '@/shared/lib/http-client';
import { HELPDESK_ENDPOINTS } from '../constants/helpdesk.constants';
import type { TicketTeam } from '../enums/helpdesk.enums';
import {
  ReportSchema,
  HelpdeskOptionsSchema,
  MyTicketsSchema,
  QueueSchema,
  TicketDetailSchema,
} from '../schemas/helpdesk.schema';
import {
  moveAction,
  rateAction,
  reopenAction,
  createTicketAction,
  replyAction,
  requestAttachmentUploadAction,
  updateTicketAction,
} from '../server/helpdesk.actions';

export const helpdeskApi = {
  mine: () => httpClient.get(HELPDESK_ENDPOINTS.mine, {}, MyTicketsSchema),
  options: () => httpClient.get(HELPDESK_ENDPOINTS.options, {}, HelpdeskOptionsSchema),
  queue: (team: TicketTeam) => httpClient.get(HELPDESK_ENDPOINTS.queue, { team }, QueueSchema),
  ticket: (id: string) => httpClient.get(HELPDESK_ENDPOINTS.ticket(id), {}, TicketDetailSchema),
  requestUpload: requestAttachmentUploadAction,
  create: createTicketAction,
  reply: replyAction,
  update: updateTicketAction,
  report: (days: number) => httpClient.get(HELPDESK_ENDPOINTS.report, { days }, ReportSchema),
  reopen: reopenAction,
  rate: rateAction,
  move: moveAction,
};
