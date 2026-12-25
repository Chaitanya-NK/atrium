import { z } from 'zod';
import {
  ASSET_COST_MAX,
  ASSET_NAME_MAX,
  ASSET_NOTE_MAX,
  ASSET_NOTES_MAX,
  ASSET_SERIAL_MAX,
  ASSET_SPECS_MAX,
  HANDED_WITH_MAX,
  TAG_PATTERN,
  TAG_PREFIX,
} from '../constants/assets.constants';
import { REQUEST_DETAILS_MAX, REQUEST_REASON_MAX } from '../constants/assets.constants';
import {
  AssetCondition,
  AssetEventKind,
  AssetKind,
  AssetRequestKind,
  AssetRequestStatus,
  AssetStatus,
  AssetStatusAction,
  HolderState,
  LeaverItemState,
  RequestDecision,
} from '../enums/assets.enums';

const PersonCardSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
});
export type AssetPerson = z.infer<typeof PersonCardSchema>;

export const AssetSummarySchema = z.object({
  id: z.uuid(),
  tag: z.string(),
  kind: z.enum(AssetKind),
  name: z.string(),
  serial: z.string().nullable(),
  specs: z.string().nullable(),
  status: z.enum(AssetStatus),
  /** Who has it; also set while it's in repair for them. */
  holder: PersonCardSchema.nullable(),
  assignedOn: z.iso.date().nullable(),
  location: z.string().nullable(),
  warrantyUntil: z.iso.date().nullable(),
});
export type AssetSummary = z.infer<typeof AssetSummarySchema>;

export const AssetsOverviewSchema = z.object({
  assets: z.array(AssetSummarySchema),
  canManage: z.boolean(),
  /** Sees every asset (IT, HR, the CEO): the Leaving tab is theirs too. */
  seesAll: z.boolean(),
});
export type AssetsOverview = z.infer<typeof AssetsOverviewSchema>;

/** { field: [before, after] }; cost and notes come as [null, null] for people who can't see them. */
const ChangesSchema = z.record(z.string(), z.tuple([z.unknown(), z.unknown()]));
export type AssetChanges = z.infer<typeof ChangesSchema>;

export const AssetEventSchema = z.object({
  id: z.uuid(),
  kind: z.enum(AssetEventKind),
  /** Who it was about: who got it, or who gave it back. */
  person: PersonCardSchema.nullable(),
  condition: z.enum(AssetCondition).nullable(),
  note: z.string().nullable(),
  changes: ChangesSchema.nullable(),
  happenedOn: z.iso.date(),
  /** Who in IT did it. */
  actorName: z.string().nullable(),
});
export type AssetEvent = z.infer<typeof AssetEventSchema>;

export const AssetDetailSchema = z.object({
  id: z.uuid(),
  tag: z.string(),
  kind: z.enum(AssetKind),
  name: z.string(),
  serial: z.string().nullable(),
  specs: z.string().nullable(),
  status: z.enum(AssetStatus),
  holder: PersonCardSchema.nullable(),
  /** Whether the holder is still here, serving notice, or gone. */
  holderState: z.enum(HolderState),
  assignedOn: z.iso.date().nullable(),
  handedWith: z.string().nullable(),
  locationId: z.uuid().nullable(),
  location: z.string().nullable(),
  purchasedOn: z.iso.date().nullable(),
  /** null for people who don't see every asset, or when nobody entered it. */
  cost: z.number().nullable(),
  warrantyUntil: z.iso.date().nullable(),
  notes: z.string().nullable(),
  createdBy: z.string().nullable(),
  createdOn: z.iso.date(),
  canManage: z.boolean(),
  seesCost: z.boolean(),
  history: z.array(AssetEventSchema),
});
export type AssetDetail = z.infer<typeof AssetDetailSchema>;

export const MyAssetSchema = z.object({
  id: z.uuid(),
  tag: z.string(),
  kind: z.enum(AssetKind),
  name: z.string(),
  serial: z.string().nullable(),
  specs: z.string().nullable(),
  status: z.enum(AssetStatus),
  assignedOn: z.iso.date().nullable(),
  handedWith: z.string().nullable(),
  warrantyUntil: z.iso.date().nullable(),
});
export type MyAsset = z.infer<typeof MyAssetSchema>;
export const MyAssetsSchema = z.object({ assets: z.array(MyAssetSchema) });

const OptionPersonSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  location: z.string().nullable(),
  /** How many assets they have now. */
  assets: z.number().int(),
});
export type AssetCandidate = z.infer<typeof OptionPersonSchema>;

export const AssetFormOptionsSchema = z.object({
  locations: z.array(z.object({ id: z.uuid(), name: z.string() })),
  people: z.array(OptionPersonSchema),
  /** The next free tag of each kind. */
  nextTags: z.record(z.enum(AssetKind), z.string()),
});
export type AssetFormOptions = z.infer<typeof AssetFormOptionsSchema>;

export const AssetParamsSchema = z.object({ id: z.uuid() });

const AssetLinkSchema = z.object({ id: z.uuid(), tag: z.string(), name: z.string() });

export const AssetRequestSchema = z.object({
  id: z.uuid(),
  /** null on your own list. */
  person: PersonCardSchema.nullable(),
  location: z.string().nullable(),
  kind: z.enum(AssetRequestKind),
  assetKind: z.enum(AssetKind).nullable(),
  /** A problem: the asset it's about. Something new, once given: what they got. */
  asset: AssetLinkSchema.nullable(),
  details: z.string(),
  reason: z.string().nullable(),
  status: z.enum(AssetRequestStatus),
  decidedBy: z.string().nullable(),
  decidedOn: z.iso.date().nullable(),
  decisionNote: z.string().nullable(),
  createdOn: z.iso.date(),
});
export type AssetRequest = z.infer<typeof AssetRequestSchema>;
export const AssetRequestsSchema = z.object({ requests: z.array(AssetRequestSchema) });

export const LeaverItemSchema = z.object({
  assetId: z.uuid(),
  tag: z.string(),
  kind: z.enum(AssetKind),
  name: z.string(),
  serial: z.string().nullable(),
  state: z.enum(LeaverItemState),
  status: z.enum(AssetStatus),
  /** With them: since when. Back: the day it came back (or was given up as lost). */
  on: z.iso.date().nullable(),
  /** With them: what went with it. Back: IT's note. */
  note: z.string().nullable(),
  condition: z.enum(AssetCondition).nullable(),
  /** Who in IT took it back. */
  by: z.string().nullable(),
});
export type LeaverItem = z.infer<typeof LeaverItemSchema>;

export const LeaverSchema = z.object({
  employeeId: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
  department: z.string().nullable(),
  location: z.string().nullable(),
  lastWorkingDay: z.iso.date().nullable(),
  exitReason: z.string().nullable(),
  /** Gone already, with something still out. */
  exited: z.boolean(),
  items: z.array(LeaverItemSchema),
});
export type Leaver = z.infer<typeof LeaverSchema>;
export const LeaversSchema = z.object({ leavers: z.array(LeaverSchema) });

export const HandoverSchema = z.object({
  employeeId: z.uuid(),
  name: z.string(),
  empCode: z.string(),
  title: z.string(),
  department: z.string().nullable(),
  location: z.string().nullable(),
  lastWorkingDay: z.iso.date().nullable(),
  items: z.array(LeaverItemSchema),
});
export type Handover = z.infer<typeof HandoverSchema>;

export const PersonAssetSchema = z.object({
  id: z.uuid(),
  tag: z.string(),
  kind: z.enum(AssetKind),
  name: z.string(),
  status: z.enum(AssetStatus),
  assignedOn: z.iso.date().nullable(),
});
export type PersonAsset = z.infer<typeof PersonAssetSchema>;
export const PersonAssetsSchema = z.object({ assets: z.array(PersonAssetSchema) });

// ---- Forms and actions ----

const optionalDate = z.iso.date().or(z.literal(''));
const note = (message: string) => z.string().trim().max(ASSET_NOTE_MAX, message);

interface AssetFormMessages {
  tagInvalid: string;
  tagWrongKind: string;
  nameRequired: string;
  nameTooLong: string;
  serialTooLong: string;
  specsTooLong: string;
  notesTooLong: string;
  costInvalid: string;
  warrantyBeforePurchase: string;
  assignedOnRequired: string;
  handedWithTooLong: string;
}

export function assetFormSchema(m: AssetFormMessages) {
  return z
    .object({
      /** Empty: a new asset. */
      assetId: z.uuid().or(z.literal('')),
      kind: z.enum(AssetKind),
      tag: z
        .string()
        .trim()
        .transform((value) => value.toUpperCase())
        .pipe(z.string().regex(TAG_PATTERN, m.tagInvalid)),
      name: z.string().trim().min(1, m.nameRequired).max(ASSET_NAME_MAX, m.nameTooLong),
      serial: z.string().trim().max(ASSET_SERIAL_MAX, m.serialTooLong),
      specs: z.string().trim().max(ASSET_SPECS_MAX, m.specsTooLong),
      /** Empty: no office. */
      locationId: z.uuid().or(z.literal('')),
      purchasedOn: optionalDate,
      cost: z
        .number(m.costInvalid)
        .min(0, m.costInvalid)
        .max(ASSET_COST_MAX, m.costInvalid)
        .nullable(),
      warrantyUntil: optionalDate,
      notes: z.string().trim().max(ASSET_NOTES_MAX, m.notesTooLong),
      /** New assets only. Empty: it goes into stock. */
      assignTo: z.uuid().or(z.literal('')),
      assignedOn: optionalDate,
      handedWith: z.string().trim().max(HANDED_WITH_MAX, m.handedWithTooLong),
    })
    .superRefine((v, ctx) => {
      if (TAG_PATTERN.test(v.tag) && !v.tag.startsWith(`${TAG_PREFIX[v.kind]}-`)) {
        ctx.addIssue({ code: 'custom', path: ['tag'], message: m.tagWrongKind });
      }
      if (v.purchasedOn && v.warrantyUntil && v.warrantyUntil < v.purchasedOn) {
        ctx.addIssue({
          code: 'custom',
          path: ['warrantyUntil'],
          message: m.warrantyBeforePurchase,
        });
      }
      if (v.assignTo && !v.assignedOn) {
        ctx.addIssue({ code: 'custom', path: ['assignedOn'], message: m.assignedOnRequired });
      }
    });
}
export type AssetFormInput = z.input<ReturnType<typeof assetFormSchema>>;
export type AssetFormValues = z.output<ReturnType<typeof assetFormSchema>>;

interface AssignFormMessages {
  personRequired: string;
  dateRequired: string;
  handedWithTooLong: string;
  noteTooLong: string;
}

export function assignFormSchema(m: AssignFormMessages) {
  return z.object({
    assetId: z.uuid(),
    employeeId: z.uuid(m.personRequired),
    on: z.iso.date(m.dateRequired),
    handedWith: z.string().trim().max(HANDED_WITH_MAX, m.handedWithTooLong),
    note: note(m.noteTooLong),
  });
}
export type AssignFormInput = z.input<ReturnType<typeof assignFormSchema>>;
export type AssignFormValues = z.output<ReturnType<typeof assignFormSchema>>;

interface TakeBackFormMessages {
  dateRequired: string;
  noteTooLong: string;
}

export function takeBackFormSchema(m: TakeBackFormMessages) {
  return z.object({
    assetId: z.uuid(),
    condition: z.enum(AssetCondition),
    on: z.iso.date(m.dateRequired),
    note: note(m.noteTooLong),
  });
}
export type TakeBackFormInput = z.input<ReturnType<typeof takeBackFormSchema>>;
export type TakeBackFormValues = z.output<ReturnType<typeof takeBackFormSchema>>;

export function statusFormSchema(m: TakeBackFormMessages) {
  return z.object({
    assetId: z.uuid(),
    action: z.enum(AssetStatusAction),
    on: z.iso.date(m.dateRequired),
    note: note(m.noteTooLong),
  });
}
export type StatusFormInput = z.input<ReturnType<typeof statusFormSchema>>;
export type StatusFormValues = z.output<ReturnType<typeof statusFormSchema>>;

interface RequestFormMessages {
  kindRequired: string;
  detailsRequired: string;
  detailsTooLong: string;
  reasonTooLong: string;
}

export function requestFormSchema(m: RequestFormMessages) {
  return z
    .object({
      kind: z.enum(AssetRequestKind),
      /** Something new: what kind. Empty for a problem. */
      assetKind: z.enum(AssetKind).or(z.literal('')),
      /** A problem: which of yours. Empty for something new. */
      assetId: z.uuid().or(z.literal('')),
      details: z
        .string()
        .trim()
        .min(1, m.detailsRequired)
        .max(REQUEST_DETAILS_MAX, m.detailsTooLong),
      reason: z.string().trim().max(REQUEST_REASON_MAX, m.reasonTooLong),
    })
    .superRefine((v, ctx) => {
      if (v.kind === AssetRequestKind.New && !v.assetKind) {
        ctx.addIssue({ code: 'custom', path: ['assetKind'], message: m.kindRequired });
      }
      if (v.kind === AssetRequestKind.Problem && !v.assetId) {
        ctx.addIssue({ code: 'custom', path: ['assetId'], message: m.kindRequired });
      }
    });
}
export type RequestFormInput = z.input<ReturnType<typeof requestFormSchema>>;
export type RequestFormValues = z.output<ReturnType<typeof requestFormSchema>>;

export const CancelRequestSchema = z.object({ requestId: z.uuid() });
export type CancelRequestInput = z.infer<typeof CancelRequestSchema>;

interface DecideFormMessages {
  assetRequired: string;
  noteRequired: string;
  noteTooLong: string;
}

export function decideFormSchema(m: DecideFormMessages) {
  return z
    .object({
      requestId: z.uuid(),
      decision: z.enum(RequestDecision),
      /** 'give': the asset from stock. */
      assetId: z.uuid().or(z.literal('')),
      note: note(m.noteTooLong),
    })
    .superRefine((v, ctx) => {
      if (v.decision === RequestDecision.Give && !v.assetId) {
        ctx.addIssue({ code: 'custom', path: ['assetId'], message: m.assetRequired });
      }
      if (v.decision === RequestDecision.Decline && !v.note) {
        ctx.addIssue({ code: 'custom', path: ['note'], message: m.noteRequired });
      }
    });
}
export type DecideFormInput = z.input<ReturnType<typeof decideFormSchema>>;
export type DecideFormValues = z.output<ReturnType<typeof decideFormSchema>>;

// ---- What the database returns ----

const PersonCardRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
  })
  .transform((r): AssetPerson => ({
    id: r.id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
  }));

/** Dates come back from postgres as Date objects at UTC midnight. */
const DateRowSchema = z.union([
  z.iso.date(),
  z.date().transform((d) => d.toISOString().slice(0, 10)),
]);
/** numeric comes back as a string. */
const NumericRowSchema = z.union([z.number(), z.string()]).transform((v) => Number(v));

export const AssetSummaryRowSchema = z
  .object({
    id: z.uuid(),
    tag: z.string(),
    kind: z.enum(AssetKind),
    name: z.string(),
    serial: z.string().nullable(),
    specs: z.string().nullable(),
    status: z.enum(AssetStatus),
    holder: PersonCardRowSchema.nullable(),
    assigned_on: DateRowSchema.nullable(),
    location: z.string().nullable(),
    warranty_until: DateRowSchema.nullable(),
  })
  .transform((r): AssetSummary => ({
    id: r.id,
    tag: r.tag,
    kind: r.kind,
    name: r.name,
    serial: r.serial,
    specs: r.specs,
    status: r.status,
    holder: r.holder,
    assignedOn: r.assigned_on,
    location: r.location,
    warrantyUntil: r.warranty_until,
  }));

export const AssetViewerRowSchema = z.object({
  can_manage: z.boolean(),
  read_scope: z.string().nullable(),
});

export const AssetRowSchema = z.object({
  id: z.uuid(),
  tag: z.string(),
  kind: z.enum(AssetKind),
  name: z.string(),
  serial: z.string().nullable(),
  specs: z.string().nullable(),
  status: z.enum(AssetStatus),
  holder: PersonCardRowSchema.nullable(),
  holder_status: z.string().nullable(),
  assigned_on: DateRowSchema.nullable(),
  handed_with: z.string().nullable(),
  location_id: z.uuid().nullable(),
  location: z.string().nullable(),
  purchased_on: DateRowSchema.nullable(),
  cost: NumericRowSchema.nullable(),
  warranty_until: DateRowSchema.nullable(),
  notes: z.string().nullable(),
  created_by: z.string().nullable(),
  created_on: DateRowSchema,
  can_manage: z.boolean(),
  sees_cost: z.boolean(),
});

export const AssetEventRowSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(AssetEventKind),
    person: PersonCardRowSchema.nullable(),
    condition: z.enum(AssetCondition).nullable(),
    note: z.string().nullable(),
    changes: ChangesSchema.nullable(),
    happened_on: DateRowSchema,
    actor_name: z.string().nullable(),
  })
  .transform((r): AssetEvent => ({
    id: r.id,
    kind: r.kind,
    person: r.person,
    condition: r.condition,
    note: r.note,
    changes: r.changes,
    happenedOn: r.happened_on,
    actorName: r.actor_name,
  }));

export const MyAssetRowSchema = z
  .object({
    id: z.uuid(),
    tag: z.string(),
    kind: z.enum(AssetKind),
    name: z.string(),
    serial: z.string().nullable(),
    specs: z.string().nullable(),
    status: z.enum(AssetStatus),
    assigned_on: DateRowSchema.nullable(),
    handed_with: z.string().nullable(),
    warranty_until: DateRowSchema.nullable(),
  })
  .transform((r): MyAsset => ({
    id: r.id,
    tag: r.tag,
    kind: r.kind,
    name: r.name,
    serial: r.serial,
    specs: r.specs,
    status: r.status,
    assignedOn: r.assigned_on,
    handedWith: r.handed_with,
    warrantyUntil: r.warranty_until,
  }));

export const AssetFormOptionsRowSchema = z
  .object({
    locations: z.array(z.object({ id: z.uuid(), name: z.string() })),
    people: z.array(OptionPersonSchema),
    next_tags: z.record(z.enum(AssetKind), z.string()),
  })
  .transform((r): AssetFormOptions => ({
    locations: r.locations,
    people: r.people,
    nextTags: r.next_tags,
  }));

export const SavedAssetRowSchema = z.object({ asset_id: z.uuid() });
export const NewStatusRowSchema = z.object({ status: z.enum(AssetStatus) });

const AssetLinkRowSchema = AssetLinkSchema;

export const AssetRequestRowSchema = z
  .object({
    id: z.uuid(),
    person: PersonCardRowSchema.nullable().optional(),
    location: z.string().nullable().optional(),
    kind: z.enum(AssetRequestKind),
    asset_kind: z.enum(AssetKind).nullable(),
    asset: AssetLinkRowSchema.nullable(),
    details: z.string(),
    reason: z.string().nullable(),
    status: z.enum(AssetRequestStatus),
    decided_by: z.string().nullable(),
    decided_on: DateRowSchema.nullable(),
    decision_note: z.string().nullable(),
    created_on: DateRowSchema,
  })
  .transform((r): AssetRequest => ({
    id: r.id,
    person: r.person ?? null,
    location: r.location ?? null,
    kind: r.kind,
    assetKind: r.asset_kind,
    asset: r.asset,
    details: r.details,
    reason: r.reason,
    status: r.status,
    decidedBy: r.decided_by,
    decidedOn: r.decided_on,
    decisionNote: r.decision_note,
    createdOn: r.created_on,
  }));

const LeaverItemRowSchema = z
  .object({
    asset_id: z.uuid(),
    tag: z.string(),
    kind: z.enum(AssetKind),
    name: z.string(),
    serial: z.string().nullable(),
    state: z.enum(LeaverItemState),
    status: z.enum(AssetStatus),
    on: z.iso.date().nullable(),
    note: z.string().nullable(),
    condition: z.enum(AssetCondition).nullable(),
    by: z.string().nullable(),
  })
  .transform((r): LeaverItem => ({
    assetId: r.asset_id,
    tag: r.tag,
    kind: r.kind,
    name: r.name,
    serial: r.serial,
    state: r.state,
    status: r.status,
    on: r.on,
    note: r.note,
    condition: r.condition,
    by: r.by,
  }));

export const LeaverRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
    department: z.string().nullable(),
    location: z.string().nullable(),
    last_working_day: DateRowSchema.nullable(),
    exit_reason: z.string().nullable(),
    exited: z.boolean(),
    items: z.array(LeaverItemRowSchema),
  })
  .transform((r): Leaver => ({
    employeeId: r.employee_id,
    name: r.name,
    title: r.title,
    photoVersion: r.photo_version,
    department: r.department,
    location: r.location,
    lastWorkingDay: r.last_working_day,
    exitReason: r.exit_reason,
    exited: r.exited,
    items: r.items,
  }));

export const HandoverRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    emp_code: z.string(),
    title: z.string(),
    department: z.string().nullable(),
    location: z.string().nullable(),
    last_working_day: DateRowSchema.nullable(),
    items: z.array(LeaverItemRowSchema),
  })
  .transform((r): Handover => ({
    employeeId: r.employee_id,
    name: r.name,
    empCode: r.emp_code,
    title: r.title,
    department: r.department,
    location: r.location,
    lastWorkingDay: r.last_working_day,
    items: r.items,
  }));

export const PersonAssetRowSchema = z
  .object({
    id: z.uuid(),
    tag: z.string(),
    kind: z.enum(AssetKind),
    name: z.string(),
    status: z.enum(AssetStatus),
    assigned_on: DateRowSchema.nullable(),
  })
  .transform((r): PersonAsset => ({
    id: r.id,
    tag: r.tag,
    kind: r.kind,
    name: r.name,
    status: r.status,
    assignedOn: r.assigned_on,
  }));

export const CreatedRequestRowSchema = z.object({
  request_id: z.uuid(),
  requester: z.string(),
  asset_label: z.string().nullable(),
  notify: z.array(z.object({ email: z.email(), name: z.string() })),
});
