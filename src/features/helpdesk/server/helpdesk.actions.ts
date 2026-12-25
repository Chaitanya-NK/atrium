'use server';

import { after } from 'next/server';
import { createAction } from '@/server/actions/action';
import {
  MOVE_RULES,
  RATE_RULES,
  REOPEN_RULES,
  CREATE_TICKET_RULES,
  REPLY_RULES,
  UPDATE_TICKET_RULES,
  UPLOAD_RULES,
} from '../constants/helpdesk.constants';
import { TicketMessageKind, TicketStatus } from '../enums/helpdesk.enums';
import {
  MoveSchema,
  RateSchema,
  TicketIdSchema,
  newTicketSchema,
  ReplySchema,
  RequestUploadSchema,
  UpdateTicketSchema,
} from '../schemas/helpdesk.schema';
import { helpdeskRepository } from './helpdesk.repository';
import { sendTicketEmails } from './ticket-email';

export const requestAttachmentUploadAction = createAction({
  input: RequestUploadSchema,
  rules: UPLOAD_RULES,
  run: ({ session, input }) => helpdeskRepository.requestUpload(session.userId, input.contentType),
});

// The browser shows translated messages; here only the rules matter.
export const createTicketAction = createAction({
  input: newTicketSchema({
    categoryRequired: 'categoryRequired',
    subjectRequired: 'subjectRequired',
    subjectTooLong: 'subjectTooLong',
    bodyRequired: 'bodyRequired',
    bodyTooLong: 'bodyTooLong',
  }),
  rules: CREATE_TICKET_RULES,
  run: async ({ session, input }) => {
    const created = await helpdeskRepository.create(session.userId, input);
    // After the answer goes back, so nobody waits on the emails.
    after(() =>
      sendTicketEmails({
        kind: 'new',
        notify: created.notify,
        ticketId: created.ticketId,
        ticketRef: created.ref,
        subject: input.subject,
        author: created.requester,
        team: input.team,
        body: input.body,
      }),
    );
    return { ticketId: created.ticketId, ref: created.ref };
  },
});

export const replyAction = createAction({
  input: ReplySchema,
  rules: REPLY_RULES,
  run: async ({ session, input }) => {
    const row = await helpdeskRepository.reply(session.userId, input);
    if (input.kind === TicketMessageKind.Reply && row.notify.length > 0) {
      const kind = !row.to_requester
        ? 'requester_reply'
        : row.status === TicketStatus.Waiting
          ? 'waiting'
          : row.status === TicketStatus.Resolved
            ? 'resolved'
            : 'reply';
      after(() =>
        sendTicketEmails({
          kind,
          notify: row.notify,
          ticketId: input.ticketId,
          ticketRef: row.ref,
          subject: row.subject,
          author: session.name,
          team: row.team,
          body: input.body,
        }),
      );
    }
    return { status: row.status };
  },
});

export const updateTicketAction = createAction({
  input: UpdateTicketSchema,
  rules: UPDATE_TICKET_RULES,
  run: async ({ session, input }) => {
    const row = await helpdeskRepository.update(session.userId, input);
    if (row.resolved && row.notify.length > 0) {
      after(() =>
        sendTicketEmails({
          kind: 'resolved',
          notify: row.notify,
          ticketId: input.ticketId,
          ticketRef: row.ref,
          subject: row.subject,
          author: session.name,
          team: row.team,
          body: '',
        }),
      );
    }
    return { resolved: row.resolved };
  },
});

export const reopenAction = createAction({
  input: TicketIdSchema,
  rules: REOPEN_RULES,
  run: async ({ session, input }) => {
    const row = await helpdeskRepository.reopen(session.userId, input);
    after(() =>
      sendTicketEmails({
        kind: 'requester_reply',
        notify: row.notify,
        ticketId: input.ticketId,
        ticketRef: row.ref,
        subject: row.subject,
        author: session.name,
        team: row.team,
        body: "Reopened: it isn't sorted yet.",
      }),
    );
  },
});

export const rateAction = createAction({
  input: RateSchema,
  rules: RATE_RULES,
  run: ({ session, input }) => helpdeskRepository.rate(session.userId, input),
});

export const moveAction = createAction({
  input: MoveSchema,
  rules: MOVE_RULES,
  run: async ({ session, input }) => {
    const row = await helpdeskRepository.move(session.userId, input);
    after(() =>
      sendTicketEmails({
        kind: 'new',
        notify: row.notify,
        ticketId: input.ticketId,
        ticketRef: row.ref,
        subject: row.subject,
        author: row.requester,
        team: input.team,
        body: input.note || `Handed over by ${session.name} (was ${row.old_ref}).`,
      }),
    );
    return { ref: row.ref };
  },
});
