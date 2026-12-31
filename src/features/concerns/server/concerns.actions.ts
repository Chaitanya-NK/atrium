'use server';

// Everything that takes a case code is a POST (a server action), so the code never lands in a
// URL, a browser history or a server log.
import { createAction } from '@/server/actions/action';
import { CASE_RULES, HANDLE_RULES, REPORT_RULES } from '../constants/concerns.constants';
import {
  CloseCaseSchema,
  FileRefSchema,
  HandlerFileSchema,
  HandlerReplySchema,
  UpdateCaseSchema,
  FileStartSchema,
  RefSchema,
  ReplySchema,
  ReportSchema,
} from '../schemas/concerns.schema';
import { concernsRepository } from './concerns.repository';

export const reportConcernAction = createAction({
  input: ReportSchema,
  rules: REPORT_RULES,
  run: ({ session, input }) => concernsRepository.report(session.userId, input),
});

export const openCaseAction = createAction({
  input: RefSchema,
  rules: CASE_RULES,
  run: ({ session, input }) => concernsRepository.open(session.userId, input),
});

export const replyCaseAction = createAction({
  input: ReplySchema,
  rules: CASE_RULES,
  run: ({ session, input }) => concernsRepository.reply(session.userId, input.ref, input.body),
});

export const startFileAction = createAction({
  input: FileStartSchema,
  rules: CASE_RULES,
  run: ({ session, input }) => concernsRepository.startFile(session.userId, input),
});

export const fileReadyAction = createAction({
  input: FileRefSchema,
  rules: CASE_RULES,
  run: ({ session, input }) =>
    concernsRepository.fileReady(session.userId, input.ref, input.fileId),
});

export const fileUrlAction = createAction({
  input: FileRefSchema,
  rules: CASE_RULES,
  run: ({ session, input }) => concernsRepository.fileUrl(session.userId, input.ref, input.fileId),
});

// ---- Handlers ----
export const updateCaseAction = createAction({
  input: UpdateCaseSchema,
  rules: HANDLE_RULES,
  run: ({ session, input }) => concernsRepository.update(session.userId, input),
});

export const handlerReplyAction = createAction({
  input: HandlerReplySchema,
  rules: HANDLE_RULES,
  run: ({ session, input }) =>
    concernsRepository.handlerReply(session.userId, input.id, input.body, input.internal),
});

export const closeCaseAction = createAction({
  input: CloseCaseSchema,
  rules: HANDLE_RULES,
  run: ({ session, input }) =>
    concernsRepository.close(session.userId, input.id, input.outcome, input.note),
});

export const handlerFileUrlAction = createAction({
  input: HandlerFileSchema,
  rules: HANDLE_RULES,
  run: ({ session, input }) => concernsRepository.handlerFileUrl(session.userId, input.fileId),
});
