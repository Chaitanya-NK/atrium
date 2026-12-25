import { z } from 'zod';
import {
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_FILES,
  ATTACHMENT_TYPES,
  BODY_MAX,
  SUBJECT_MAX,
} from '../constants/helpdesk.constants';
import {
  TicketMessageKind,
  TicketPriority,
  TicketStatus,
  TicketTeam,
} from '../enums/helpdesk.enums';

const PersonCardSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
});
export type TicketPerson = z.infer<typeof PersonCardSchema>;

export const CategorySchema = z.object({ id: z.uuid(), team: z.enum(TicketTeam), key: z.string() });
export type TicketCategory = z.infer<typeof CategorySchema>;

export const HelpdeskOptionsSchema = z.object({
  categories: z.array(CategorySchema),
  /** The teams whose tickets the viewer answers. */
  agentTeams: z.array(z.enum(TicketTeam)),
});
export type HelpdeskOptions = z.infer<typeof HelpdeskOptionsSchema>;

export const MyTicketSchema = z.object({
  id: z.uuid(),
  ref: z.string(),
  team: z.enum(TicketTeam),
  category: z.string(),
  subject: z.string(),
  status: z.enum(TicketStatus),
  priority: z.enum(TicketPriority),
  assignee: z.string().nullable(),
  /** Who wrote the last reply, and whether it was the team. */
  lastBy: z.string().nullable(),
  lastByTeam: z.boolean(),
  updatedAt: z.iso.datetime({ offset: true }),
  assetTag: z.string().nullable(),
});
export type MyTicket = z.infer<typeof MyTicketSchema>;
export const MyTicketsSchema = z.object({ tickets: z.array(MyTicketSchema) });

export const QueueTicketSchema = z.object({
  id: z.uuid(),
  ref: z.string(),
  category: z.string(),
  subject: z.string(),
  status: z.enum(TicketStatus),
  priority: z.enum(TicketPriority),
  requester: PersonCardSchema,
  location: z.string().nullable(),
  assignee: PersonCardSchema.nullable(),
  assetTag: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
  replies: z.number().int(),
});
export type QueueTicket = z.infer<typeof QueueTicketSchema>;
export const QueueSchema = z.object({ tickets: z.array(QueueTicketSchema) });

export const AttachmentSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  size: z.number().int(),
  type: z.string(),
});
export type TicketAttachment = z.infer<typeof AttachmentSchema>;

export const TicketMessageSchema = z.object({
  id: z.uuid(),
  kind: z.enum(TicketMessageKind),
  author: PersonCardSchema.nullable(),
  /** Written by the team rather than the person who raised it. */
  fromTeam: z.boolean(),
  body: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  attachments: z.array(AttachmentSchema),
});
export type TicketMessage = z.infer<typeof TicketMessageSchema>;

export const TicketEventSchema = z.object({
  kind: z.string(),
  actor: z.string().nullable(),
  details: z.record(z.string(), z.unknown()),
  createdAt: z.iso.datetime({ offset: true }),
});
export type TicketEvent = z.infer<typeof TicketEventSchema>;

export const TicketDetailSchema = z.object({
  id: z.uuid(),
  ref: z.string(),
  team: z.enum(TicketTeam),
  categoryId: z.uuid(),
  category: z.string(),
  subject: z.string(),
  status: z.enum(TicketStatus),
  priority: z.enum(TicketPriority),
  requester: PersonCardSchema,
  requesterPlace: z.string().nullable(),
  /** How many other tickets the person has raised. */
  earlier: z.number().int(),
  assignee: PersonCardSchema.nullable(),
  asset: z
    .object({ id: z.uuid(), tag: z.string(), name: z.string(), status: z.string() })
    .nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  firstRepliedAt: z.iso.datetime({ offset: true }).nullable(),
  resolvedAt: z.iso.datetime({ offset: true }).nullable(),
  isAgent: z.boolean(),
  isRequester: z.boolean(),
  /** For the team: who can have it. */
  teamPeople: z.array(z.object({ id: z.uuid(), name: z.string() })),
  messages: z.array(TicketMessageSchema),
  events: z.array(TicketEventSchema),
});
export type TicketDetail = z.infer<typeof TicketDetailSchema>;

export const TicketParamsSchema = z.object({ id: z.uuid() });
export const QueueQuerySchema = z.object({ team: z.enum(TicketTeam) });

// ---- Uploads, forms and actions ----

export const AttachmentTypeSchema = z.enum(ATTACHMENT_TYPES);
export type AttachmentType = z.infer<typeof AttachmentTypeSchema>;

export const RequestUploadSchema = z.object({
  contentType: AttachmentTypeSchema,
  size: z.number().int().positive().max(ATTACHMENT_MAX_BYTES),
});
export type RequestUploadInput = z.infer<typeof RequestUploadSchema>;

export const UploadTargetSchema = z.object({
  uploadId: z.uuid(),
  url: z.string(),
  fields: z.record(z.string(), z.string()),
});
export type UploadTarget = z.infer<typeof UploadTargetSchema>;

/** A finished upload, with the name and size the browser knows. */
export const UploadedFileSchema = z.object({
  uploadId: z.uuid(),
  name: z.string().trim().min(1).max(200),
  size: z.number().int().positive().max(ATTACHMENT_MAX_BYTES),
});
export type UploadedFile = z.infer<typeof UploadedFileSchema>;
const files = z.array(UploadedFileSchema).max(ATTACHMENT_MAX_FILES);

interface NewTicketMessages {
  categoryRequired: string;
  subjectRequired: string;
  subjectTooLong: string;
  bodyRequired: string;
  bodyTooLong: string;
}

export function newTicketSchema(m: NewTicketMessages) {
  return z.object({
    team: z.enum(TicketTeam),
    categoryId: z.uuid(m.categoryRequired),
    priority: z.enum(TicketPriority),
    subject: z.string().trim().min(1, m.subjectRequired).max(SUBJECT_MAX, m.subjectTooLong),
    body: z.string().trim().min(1, m.bodyRequired).max(BODY_MAX, m.bodyTooLong),
    /** IT only, optional: one of your assets. */
    assetId: z.uuid().or(z.literal('')),
    files,
  });
}
export type NewTicketInput = z.input<ReturnType<typeof newTicketSchema>>;
export type NewTicketValues = z.output<ReturnType<typeof newTicketSchema>>;

export const ReplySchema = z.object({
  ticketId: z.uuid(),
  kind: z.enum(TicketMessageKind),
  body: z.string().trim().min(1).max(BODY_MAX),
  /** The team, with a reply: move it on at the same time. */
  status: z.enum([TicketStatus.InProgress, TicketStatus.Waiting, TicketStatus.Resolved]).nullable(),
  files,
});
export type ReplyInput = z.infer<typeof ReplySchema>;

export const UpdateTicketSchema = z.object({
  ticketId: z.uuid(),
  status: z.enum(TicketStatus).nullable(),
  priority: z.enum(TicketPriority).nullable(),
  categoryId: z.uuid().nullable(),
  assigneeId: z.uuid().nullable(),
});
export type UpdateTicketInput = z.infer<typeof UpdateTicketSchema>;

// ---- What the database returns ----

const PersonCardRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
  })
  .transform((r): TicketPerson => ({
    id: r.id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
  }));
/** timestamptz comes back as a Date. */
const TimeRowSchema = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);

export const OptionsRowSchema = z
  .object({ categories: z.array(CategorySchema), agent_teams: z.array(z.enum(TicketTeam)) })
  .transform((r): HelpdeskOptions => ({ categories: r.categories, agentTeams: r.agent_teams }));

export const MyTicketRowSchema = z
  .object({
    id: z.uuid(),
    ref: z.string(),
    team: z.enum(TicketTeam),
    category: z.string(),
    subject: z.string(),
    status: z.enum(TicketStatus),
    priority: z.enum(TicketPriority),
    assignee: z.string().nullable(),
    last_by: z.string().nullable(),
    last_by_team: z.boolean(),
    updated_at: TimeRowSchema,
    asset_tag: z.string().nullable(),
  })
  .transform((r): MyTicket => ({
    id: r.id,
    ref: r.ref,
    team: r.team,
    category: r.category,
    subject: r.subject,
    status: r.status,
    priority: r.priority,
    assignee: r.assignee,
    lastBy: r.last_by,
    lastByTeam: r.last_by_team,
    updatedAt: r.updated_at,
    assetTag: r.asset_tag,
  }));

export const QueueRowSchema = z
  .object({
    id: z.uuid(),
    ref: z.string(),
    category: z.string(),
    subject: z.string(),
    status: z.enum(TicketStatus),
    priority: z.enum(TicketPriority),
    requester: PersonCardRowSchema,
    location: z.string().nullable(),
    assignee: PersonCardRowSchema.nullable(),
    asset_tag: z.string().nullable(),
    created_at: TimeRowSchema,
    updated_at: TimeRowSchema,
    replies: z.number().int(),
  })
  .transform((r): QueueTicket => ({
    id: r.id,
    ref: r.ref,
    category: r.category,
    subject: r.subject,
    status: r.status,
    priority: r.priority,
    requester: r.requester,
    location: r.location,
    assignee: r.assignee,
    assetTag: r.asset_tag,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    replies: r.replies,
  }));

export const TicketRowSchema = z.object({
  id: z.uuid(),
  ref: z.string(),
  team: z.enum(TicketTeam),
  category_id: z.uuid(),
  category: z.string(),
  subject: z.string(),
  status: z.enum(TicketStatus),
  priority: z.enum(TicketPriority),
  requester: PersonCardRowSchema,
  requester_place: z.string().nullable(),
  earlier: z.number().int(),
  assignee: PersonCardRowSchema.nullable(),
  asset: z
    .object({ id: z.uuid(), tag: z.string(), name: z.string(), status: z.string() })
    .nullable(),
  created_at: TimeRowSchema,
  first_replied_at: TimeRowSchema.nullable(),
  resolved_at: TimeRowSchema.nullable(),
  is_agent: z.boolean(),
  is_requester: z.boolean(),
  team_people: z.array(z.object({ id: z.uuid(), name: z.string() })),
});

export const MessageRowSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(TicketMessageKind),
    author: PersonCardRowSchema.nullable(),
    from_team: z.boolean(),
    body: z.string(),
    created_at: TimeRowSchema,
    attachments: z.array(AttachmentSchema),
  })
  .transform((r): TicketMessage => ({
    id: r.id,
    kind: r.kind,
    author: r.author,
    fromTeam: r.from_team,
    body: r.body,
    createdAt: r.created_at,
    attachments: r.attachments,
  }));

export const EventRowSchema = z
  .object({
    kind: z.string(),
    actor: z.string().nullable(),
    details: z.record(z.string(), z.unknown()),
    created_at: TimeRowSchema,
  })
  .transform((r): TicketEvent => ({
    kind: r.kind,
    actor: r.actor,
    details: r.details,
    createdAt: r.created_at,
  }));

const NotifySchema = z.array(z.object({ email: z.email(), name: z.string() }));
export type NotifyList = z.infer<typeof NotifySchema>;

export const CreatedRowSchema = z.object({
  ticket_id: z.uuid(),
  ref: z.string(),
  requester: z.string(),
  notify: NotifySchema,
});
export const RepliedRowSchema = z.object({
  message_id: z.uuid(),
  ref: z.string(),
  team: z.enum(TicketTeam),
  subject: z.string(),
  status: z.enum(TicketStatus),
  to_requester: z.boolean(),
  notify: NotifySchema,
});
export const UpdatedRowSchema = z.object({
  ref: z.string(),
  team: z.enum(TicketTeam),
  subject: z.string(),
  resolved: z.boolean(),
  notify: NotifySchema,
});
export const AttachmentRowSchema = z.object({
  storage_key: z.string(),
  file_name: z.string(),
  content_type: z.string(),
});
export const IdRowSchema = z.object({ id: z.uuid() });
