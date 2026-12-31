import { z } from 'zod';
import {
  BODY_MAX,
  BODY_MIN,
  CONCERN_KINDS,
  CONCERN_OUTCOMES,
  CONCERN_STATUSES,
  FILE_MAX_BYTES,
  FILE_TYPES,
  MESSAGE_MAX,
  PEOPLE_MAX,
  PLACE_MAX,
} from '../constants/concerns.constants';

const Day = z.union([z.date().transform((d) => d.toISOString().slice(0, 10)), z.iso.date()]);
const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);
const Kind = z.enum(CONCERN_KINDS);
const Status = z.enum(CONCERN_STATUSES);

// ---- What the browser gets ----

const FileSchema = z.object({ id: z.uuid(), name: z.string(), size: z.number().int() });
export type ConcernFile = z.infer<typeof FileSchema>;
const MessageSchema = z.object({
  id: z.uuid(),
  fromReporter: z.boolean(),
  body: z.string(),
  at: z.iso.datetime({ offset: true }),
  files: z.array(FileSchema),
});
export type ConcernMessage = z.infer<typeof MessageSchema>;

/** A case as its reporter sees it (rc_reporter_view). */
export const CaseSchema = z.object({
  id: z.uuid(),
  kind: Kind,
  anonymous: z.boolean(),
  status: Status,
  body: z.string(),
  happenedOn: z.iso.date().nullable(),
  place: z.string(),
  people: z.string(),
  receivedAt: z.iso.datetime({ offset: true }),
  acknowledgedAt: z.iso.datetime({ offset: true }).nullable(),
  acknowledgeBy: z.iso.date(),
  outcomeBy: z.iso.date(),
  closedAt: z.iso.datetime({ offset: true }).nullable(),
  outcome: z.enum(CONCERN_OUTCOMES).nullable(),
  closingNote: z.string().nullable(),
  files: z.array(FileSchema),
  messages: z.array(MessageSchema),
});
export type ConcernCase = z.infer<typeof CaseSchema>;

export const MineItemSchema = z.object({
  id: z.uuid(),
  kind: Kind,
  status: Status,
  receivedAt: z.iso.datetime({ offset: true }),
  outcomeBy: z.iso.date(),
  lastMessageAt: z.iso.datetime({ offset: true }).nullable(),
  fromHandlers: z.number().int(),
});
export type MineItem = z.infer<typeof MineItemSchema>;
export const MineSchema = z.object({ concerns: z.array(MineItemSchema) });

// ---- What the browser sends ----

/** Which case: the reporter's own by id, or an anonymous one by its code. */
export const RefSchema = z
  .object({ id: z.uuid().nullable(), code: z.string().trim().max(40).nullable() })
  .refine((r) => (r.id === null) !== (r.code === null), { path: ['code'] });
export type CaseRef = z.infer<typeof RefSchema>;

export const ReportSchema = z.object({
  kind: Kind,
  anonymous: z.boolean(),
  body: z.string().trim().min(BODY_MIN).max(BODY_MAX),
  happenedOn: z.iso.date().nullable(),
  place: z.string().trim().max(PLACE_MAX),
  people: z.string().trim().max(PEOPLE_MAX),
});
export type ReportInput = z.infer<typeof ReportSchema>;

export const ReplySchema = z.object({
  ref: RefSchema,
  body: z.string().trim().min(1).max(MESSAGE_MAX),
});
export const FileStartSchema = z.object({
  ref: RefSchema,
  messageId: z.uuid().nullable(),
  name: z.string().min(1).max(255),
  size: z.number().int().min(1).max(FILE_MAX_BYTES),
  contentType: z.enum(FILE_TYPES),
});
export type FileStartInput = z.infer<typeof FileStartSchema>;
export const FileRefSchema = z.object({ ref: RefSchema, fileId: z.uuid() });

// ---- What the database returns ----

export const MineRowSchema = z
  .object({
    id: z.uuid(),
    kind: Kind,
    status: Status,
    received_at: Time,
    outcome_by: Day,
    last_message_at: Time.nullable(),
    from_handlers: z.number().int(),
  })
  .transform((r): MineItem => ({
    id: r.id,
    kind: r.kind,
    status: r.status,
    receivedAt: r.received_at,
    outcomeBy: r.outcome_by,
    lastMessageAt: r.last_message_at,
    fromHandlers: r.from_handlers,
  }));
