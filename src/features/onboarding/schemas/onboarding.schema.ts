import { z } from 'zod';
import { DUE_DAYS_MAX, TASK_HINT_MAX, TASK_TITLE_MAX } from '../constants/onboarding.constants';
import { OnboardingLink, OnboardingOwner, OnboardingStage } from '../enums/onboarding.enums';

const PersonSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  title: z.string(),
  photoVersion: z.number().nullable(),
});
export type OnboardingPerson = z.infer<typeof PersonSchema>;

export const ViewerSchema = z.object({
  /** HR's board, every checklist and the templates. */
  canManage: z.boolean(),
  isIt: z.boolean(),
  /** The viewer's own tasks still to do. */
  openTasks: z.number().int(),
  /** The viewer is joining: they have a welcome page, and to-dos still open on it. */
  hasWelcome: z.boolean(),
  welcomeTodos: z.number().int(),
});
export type OnboardingViewer = z.infer<typeof ViewerSchema>;

const OwnerCountSchema = z.object({
  owner: z.enum(OnboardingOwner),
  total: z.number().int(),
  done: z.number().int(),
});
export type OwnerCount = z.infer<typeof OwnerCountSchema>;

export const BoardRowSchema = z.object({
  id: z.uuid(),
  employeeId: z.uuid(),
  person: PersonSchema,
  department: z.string(),
  location: z.string(),
  manager: z.string().nullable(),
  buddy: PersonSchema.nullable(),
  hr: z.string().nullable(),
  startDate: z.iso.date(),
  stage: z.enum(OnboardingStage),
  total: z.number().int(),
  done: z.number().int(),
  late: z.number().int(),
  /** The first few late tasks, earliest first. */
  lateTitles: z.array(z.string()),
  /** Tasks due before day 1, and how many are done. */
  beforeTotal: z.number().int(),
  beforeDone: z.number().int(),
  owners: z.array(OwnerCountSchema),
});
export type BoardRow = z.infer<typeof BoardRowSchema>;
export const BoardSchema = z.object({ rows: z.array(BoardRowSchema) });

export const ChecklistTaskSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  hint: z.string().nullable(),
  owner: z.enum(OnboardingOwner),
  dueDate: z.iso.date(),
  /** Days from the start date: negative before it, 0 on day 1. */
  dueDays: z.number().int(),
  joinerSees: z.boolean(),
  link: z.enum(OnboardingLink).nullable(),
  doneAt: z.iso.datetime({ offset: true }).nullable(),
  doneBy: z.string().nullable(),
  oneOff: z.boolean(),
  addedBy: z.string().nullable(),
});
export type ChecklistTask = z.infer<typeof ChecklistTaskSchema>;

export const ChecklistSchema = z.object({
  id: z.uuid(),
  employeeId: z.uuid(),
  person: PersonSchema,
  email: z.string(),
  department: z.string(),
  location: z.string(),
  manager: PersonSchema.nullable(),
  buddy: PersonSchema.nullable(),
  hr: PersonSchema.nullable(),
  startDate: z.iso.date(),
  stage: z.enum(OnboardingStage),
  tasks: z.array(ChecklistTaskSchema),
});
export type Checklist = z.infer<typeof ChecklistSchema>;

export const MyTaskSchema = z.object({
  id: z.uuid(),
  onboardingId: z.uuid(),
  person: PersonSchema,
  department: z.string(),
  location: z.string(),
  startDate: z.iso.date(),
  /** The joiner's own to-dos, and how many they've done. */
  joinerTotal: z.number().int(),
  joinerDone: z.number().int(),
  title: z.string(),
  hint: z.string().nullable(),
  owner: z.enum(OnboardingOwner),
  dueDate: z.iso.date(),
  dueDays: z.number().int(),
  link: z.enum(OnboardingLink).nullable(),
  doneAt: z.iso.datetime({ offset: true }).nullable(),
  doneBy: z.string().nullable(),
  oneOff: z.boolean(),
  canRemove: z.boolean(),
  /** IT tasks made from the welcome kit: which extra. */
  kitItem: z.string().nullable(),
  /** The kit the joiner picked, for IT. match: how the laptop's stock names start. */
  kit: z
    .object({
      laptop: z.string(),
      match: z.string(),
      tshirt: z.string(),
      keyboard: z.string(),
      extras: z.array(z.string()),
    })
    .nullable(),
});
export type MyTask = z.infer<typeof MyTaskSchema>;
export const MyTasksSchema = z.object({ tasks: z.array(MyTaskSchema) });

export const TemplateTaskSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  hint: z.string().nullable(),
  owner: z.enum(OnboardingOwner),
  dueDays: z.number().int(),
  joinerSees: z.boolean(),
  link: z.enum(OnboardingLink).nullable(),
});
export type TemplateTask = z.infer<typeof TemplateTaskSchema>;

export const TemplateSchema = z.object({
  /** null: the company's, for everyone. */
  departmentId: z.uuid().nullable(),
  name: z.string().nullable(),
  tasks: z.array(TemplateTaskSchema),
});
export type Template = z.infer<typeof TemplateSchema>;
export const TemplatesSchema = z.object({ templates: z.array(TemplateSchema) });

// ---- What the browser sends ----

export const ChecklistParamsSchema = z.object({ id: z.uuid() });

export const SetDoneSchema = z.object({ taskId: z.uuid(), done: z.boolean() });
export type SetDoneInput = z.infer<typeof SetDoneSchema>;

export const RemoveTaskSchema = z.object({ taskId: z.uuid() });
export type RemoveTaskInput = z.infer<typeof RemoveTaskSchema>;

export const SetBuddySchema = z.object({
  onboardingId: z.uuid(),
  /** '': nobody. */
  buddyId: z.uuid().or(z.literal('')),
});
export type SetBuddyInput = z.infer<typeof SetBuddySchema>;

export const TemplateRemoveSchema = z.object({ taskId: z.uuid() });
export type TemplateRemoveInput = z.infer<typeof TemplateRemoveSchema>;

interface TaskMessages {
  titleRequired: string;
  titleTooLong: string;
  hintTooLong: string;
}

const taskText = (m: TaskMessages) => ({
  title: z.string().trim().min(1, m.titleRequired).max(TASK_TITLE_MAX, m.titleTooLong),
  hint: z.string().trim().max(TASK_HINT_MAX, m.hintTooLong),
});

/** A one-off task on one person's checklist. */
export function addTaskFormSchema(m: TaskMessages & { dateRequired: string }) {
  return z.object({
    onboardingId: z.uuid(),
    ...taskText(m),
    owner: z.enum(OnboardingOwner),
    dueDate: z.iso.date(m.dateRequired),
    joinerSees: z.boolean(),
  });
}
export type AddTaskFormInput = z.input<ReturnType<typeof addTaskFormSchema>>;
export type AddTaskFormValues = z.output<ReturnType<typeof addTaskFormSchema>>;

/** A template task, new (taskId '') or changed. */
export function templateTaskFormSchema(m: TaskMessages & { dueOutOfRange: string }) {
  return z.object({
    taskId: z.uuid().or(z.literal('')),
    /** '': the company's template. */
    departmentId: z.uuid().or(z.literal('')),
    ...taskText(m),
    owner: z.enum(OnboardingOwner),
    dueDays: z
      .number(m.dueOutOfRange)
      .int()
      .min(-DUE_DAYS_MAX, m.dueOutOfRange)
      .max(DUE_DAYS_MAX, m.dueOutOfRange),
    joinerSees: z.boolean(),
    link: z.enum(OnboardingLink).or(z.literal('')),
  });
}
export type TemplateTaskFormInput = z.input<ReturnType<typeof templateTaskFormSchema>>;
export type TemplateTaskFormValues = z.output<ReturnType<typeof templateTaskFormSchema>>;

// ---- What the database returns ----

const PersonRowSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    title: z.string(),
    photo_version: z.number().nullable(),
  })
  .transform((r): OnboardingPerson => ({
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
/** timestamptz comes back as a Date. */
const TimeRowSchema = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);

export const ViewerRowSchema = z
  .object({
    can_manage: z.boolean(),
    is_it: z.boolean(),
    open_tasks: z.number().int(),
    has_welcome: z.boolean(),
    welcome_todos: z.number().int(),
  })
  .transform((r): OnboardingViewer => ({
    canManage: r.can_manage,
    isIt: r.is_it,
    openTasks: r.open_tasks,
    hasWelcome: r.has_welcome,
    welcomeTodos: r.welcome_todos,
  }));

export const BoardRowRowSchema = z
  .object({
    id: z.uuid(),
    employee_id: z.uuid(),
    person: PersonRowSchema,
    department: z.string(),
    location: z.string(),
    manager: z.string().nullable(),
    buddy: PersonRowSchema.nullable(),
    hr: z.string().nullable(),
    start_date: DateRowSchema,
    stage: z.enum(OnboardingStage),
    total: z.number().int(),
    done: z.number().int(),
    late: z.number().int(),
    late_titles: z.array(z.string()),
    before_total: z.number().int(),
    before_done: z.number().int(),
    owners: z.array(OwnerCountSchema),
  })
  .transform((r): BoardRow => ({
    id: r.id,
    employeeId: r.employee_id,
    person: r.person,
    department: r.department,
    location: r.location,
    manager: r.manager,
    buddy: r.buddy,
    hr: r.hr,
    startDate: r.start_date,
    stage: r.stage,
    total: r.total,
    done: r.done,
    late: r.late,
    lateTitles: r.late_titles,
    beforeTotal: r.before_total,
    beforeDone: r.before_done,
    owners: r.owners,
  }));

export const ChecklistRowSchema = z.object({
  id: z.uuid(),
  employee_id: z.uuid(),
  person: PersonRowSchema,
  email: z.string(),
  department: z.string(),
  location: z.string(),
  manager: PersonRowSchema.nullable(),
  buddy: PersonRowSchema.nullable(),
  hr: PersonRowSchema.nullable(),
  start_date: DateRowSchema,
  stage: z.enum(OnboardingStage),
});

export const ChecklistTaskRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    hint: z.string().nullable(),
    owner: z.enum(OnboardingOwner),
    due_date: DateRowSchema,
    due_days: z.number().int(),
    joiner_sees: z.boolean(),
    link: z.enum(OnboardingLink).nullable(),
    done_at: TimeRowSchema.nullable(),
    done_by: z.string().nullable(),
    one_off: z.boolean(),
    added_by: z.string().nullable(),
  })
  .transform((r): ChecklistTask => ({
    id: r.id,
    title: r.title,
    hint: r.hint,
    owner: r.owner,
    dueDate: r.due_date,
    dueDays: r.due_days,
    joinerSees: r.joiner_sees,
    link: r.link,
    doneAt: r.done_at,
    doneBy: r.done_by,
    oneOff: r.one_off,
    addedBy: r.added_by,
  }));

export const MyTaskRowSchema = z
  .object({
    id: z.uuid(),
    onboarding_id: z.uuid(),
    person: PersonRowSchema,
    department: z.string(),
    location: z.string(),
    start_date: DateRowSchema,
    joiner_total: z.number().int(),
    joiner_done: z.number().int(),
    title: z.string(),
    hint: z.string().nullable(),
    owner: z.enum(OnboardingOwner),
    due_date: DateRowSchema,
    due_days: z.number().int(),
    link: z.enum(OnboardingLink).nullable(),
    done_at: TimeRowSchema.nullable(),
    done_by: z.string().nullable(),
    one_off: z.boolean(),
    can_remove: z.boolean(),
    kit_item: z.string().nullable(),
    kit: MyTaskSchema.shape.kit,
  })
  .transform((r): MyTask => ({
    id: r.id,
    onboardingId: r.onboarding_id,
    person: r.person,
    department: r.department,
    location: r.location,
    startDate: r.start_date,
    joinerTotal: r.joiner_total,
    joinerDone: r.joiner_done,
    title: r.title,
    hint: r.hint,
    owner: r.owner,
    dueDate: r.due_date,
    dueDays: r.due_days,
    link: r.link,
    doneAt: r.done_at,
    doneBy: r.done_by,
    oneOff: r.one_off,
    canRemove: r.can_remove,
    kitItem: r.kit_item,
    kit: r.kit,
  }));

export const TemplateListRowSchema = z.object({
  department_id: z.uuid().nullable(),
  name: z.string().nullable(),
  tasks: z.number().int(),
});

export const TemplateTaskRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    hint: z.string().nullable(),
    owner: z.enum(OnboardingOwner),
    due_days: z.number().int(),
    joiner_sees: z.boolean(),
    link: z.enum(OnboardingLink).nullable(),
  })
  .transform((r): TemplateTask => ({
    id: r.id,
    title: r.title,
    hint: r.hint,
    owner: r.owner,
    dueDays: r.due_days,
    joinerSees: r.joiner_sees,
    link: r.link,
  }));

export const TaskIdRowSchema = z.object({ task_id: z.uuid() });
