import { z } from 'zod';
import {
  ABOUT_MAX,
  COMMENT_MAX,
  LABEL_MAX,
  ONCE_MAX_DAYS,
  OPEN_DAYS_MAX,
  OPTION_MAX,
  OPTIONS_MAX,
  OPTIONS_MIN,
  QUESTION_KINDS,
  QUESTION_MAX,
  QUESTIONS_MAX,
  SURVEY_STATES,
  TITLE_MAX,
} from '../constants/surveys.constants';
import { daysBetween } from '../utils/surveys.utils';

const Day = z.union([z.date().transform((d) => d.toISOString().slice(0, 10)), z.iso.date()]);
const AudienceKind = z.enum(['department', 'location', 'team']);
const Audience = z.array(z.object({ kind: AudienceKind, id: z.uuid(), name: z.string() }));

// ---- What the browser gets ----

export const MineSchema = z.object({
  roundId: z.uuid(),
  surveyId: z.uuid(),
  title: z.string(),
  about: z.string(),
  author: z.string(),
  number: z.number().int(),
  repeatWeeks: z.number().int().nullable(),
  opensOn: z.iso.date(),
  closesOn: z.iso.date(),
  questions: z.number().int(),
  answered: z.boolean(),
  open: z.boolean(),
});
export type MineItem = z.infer<typeof MineSchema>;
export const MineListSchema = z.object({ surveys: z.array(MineSchema), canManage: z.boolean() });

export const QuestionSchema = z.object({
  id: z.uuid(),
  position: z.number().int(),
  kind: z.enum(QUESTION_KINDS),
  text: z.string(),
  low: z.string().nullable(),
  high: z.string().nullable(),
  options: z.array(z.string()),
});
export type Question = z.infer<typeof QuestionSchema>;
export const QuestionsSchema = z.object({ questions: z.array(QuestionSchema) });

export const ManageItemSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  questions: z.number().int(),
  repeatWeeks: z.number().int().nullable(),
  openDays: z.number().int().nullable(),
  audienceAll: z.boolean(),
  audience: Audience,
  state: z.enum(SURVEY_STATES),
  roundId: z.uuid().nullable(),
  roundNumber: z.number().int().nullable(),
  opensOn: z.iso.date(),
  closesOn: z.iso.date(),
  nextOpensOn: z.iso.date().nullable(),
  answered: z.number().int(),
  invited: z.number().int(),
  stopped: z.boolean(),
  editable: z.boolean(),
  author: z.string(),
});
export type ManageItem = z.infer<typeof ManageItemSchema>;
export const ManageListSchema = z.object({ surveys: z.array(ManageItemSchema) });

const DraftQuestion = z.object({
  kind: z.enum(QUESTION_KINDS),
  text: z.string(),
  low: z.string().nullish(),
  high: z.string().nullish(),
  options: z.array(z.string()).nullish(),
});
export type DraftQuestion = z.infer<typeof DraftQuestion>;

export const TemplateSchema = z.object({
  key: z.string(),
  name: z.string(),
  questions: z.array(DraftQuestion),
});
export type SurveyTemplate = z.infer<typeof TemplateSchema>;
export const TemplatesSchema = z.object({ templates: z.array(TemplateSchema) });

export const SurveyDetailSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  about: z.string(),
  repeatWeeks: z.number().int().nullable(),
  opensOn: z.iso.date(),
  closesOn: z.iso.date().nullable(),
  openDays: z.number().int().nullable(),
  remind: z.boolean(),
  audienceAll: z.boolean(),
  audience: Audience,
  questions: z.array(DraftQuestion),
  draft: z.boolean(),
  editable: z.boolean(),
});
export type SurveyDetail = z.infer<typeof SurveyDetailSchema>;
export const SurveyGetSchema = z.object({ survey: SurveyDetailSchema.nullable() });

export const RoundSchema = z.object({
  roundId: z.uuid(),
  number: z.number().int(),
  opensOn: z.iso.date(),
  closesOn: z.iso.date(),
  answered: z.number().int(),
  invited: z.number().int(),
  open: z.boolean(),
  shown: z.boolean(),
  enps: z.number().int().nullable(),
  /** Rating question id → average, for rounds that are shown. */
  averages: z.record(z.string(), z.number()),
});
export type SurveyRound = z.infer<typeof RoundSchema>;
export const RoundsSchema = z.object({ rounds: z.array(RoundSchema) });

export const ResultSchema = z.object({
  questionId: z.uuid(),
  position: z.number().int(),
  kind: z.enum(QUESTION_KINDS),
  text: z.string(),
  low: z.string().nullable(),
  high: z.string().nullable(),
  options: z.array(z.string()),
  /** How many people answered this question. */
  responses: z.number().int(),
  /** eNPS 0–10, rating 1–5, or one per option. */
  counts: z.array(z.number().int()),
  comments: z.array(z.string()),
});
export type QuestionResult = z.infer<typeof ResultSchema>;
export const ResultsSchema = z.object({ results: z.array(ResultSchema) });

export const ExportSchema = z.object({
  rows: z.array(z.record(z.string(), z.union([z.number(), z.string(), z.array(z.number())]))),
});

// ---- What the browser sends ----

export const IdParamsSchema = z.object({ id: z.uuid() });
export const IdSchema = z.object({ id: z.uuid() });

export const AnswerValueSchema = z.object({
  questionId: z.uuid(),
  value: z.number().int().min(0).max(10).nullable(),
  choices: z
    .array(
      z
        .number()
        .int()
        .min(0)
        .max(OPTIONS_MAX - 1),
    )
    .max(OPTIONS_MAX),
  comment: z.string().trim().max(COMMENT_MAX),
});
export type AnswerValue = z.infer<typeof AnswerValueSchema>;
export const AnswerSchema = z.object({
  roundId: z.uuid(),
  answers: z.array(AnswerValueSchema).max(QUESTIONS_MAX),
});
export type AnswerInput = z.infer<typeof AnswerSchema>;

export interface SurveyFormMessages {
  titleRequired: string;
  titleTooLong: string;
  aboutTooLong: string;
  datesRequired: string;
  closesBeforeOpens: string;
  tooLongOpen: string;
  openDaysInvalid: string;
  questionsRequired: string;
  questionRequired: string;
  questionTooLong: string;
  labelTooLong: string;
  optionsInvalid: string;
  audienceRequired: string;
}

export function createSurveyFormSchema(m: SurveyFormMessages) {
  const question = z
    .object({
      kind: z.enum(QUESTION_KINDS),
      text: z.string().trim().min(1, m.questionRequired).max(QUESTION_MAX, m.questionTooLong),
      low: z.string().trim().max(LABEL_MAX, m.labelTooLong),
      high: z.string().trim().max(LABEL_MAX, m.labelTooLong),
      /** One per line in the form. */
      options: z.array(z.string().trim().max(OPTION_MAX, m.optionsInvalid)),
    })
    .refine(
      (q) => {
        if (q.kind !== 'single' && q.kind !== 'multi') return true;
        const opts = q.options.filter(Boolean);
        return (
          opts.length >= OPTIONS_MIN &&
          opts.length <= OPTIONS_MAX &&
          new Set(opts.map((o) => o.toLowerCase())).size === opts.length
        );
      },
      { path: ['options'], message: m.optionsInvalid },
    );

  return z
    .object({
      id: z.uuid().nullable(),
      title: z.string().trim().min(1, m.titleRequired).max(TITLE_MAX, m.titleTooLong),
      about: z.string().trim().max(ABOUT_MAX, m.aboutTooLong),
      repeats: z.boolean(),
      opensOn: z.iso.date({ error: m.datesRequired }),
      closesOn: z.iso.date().nullable(),
      repeatWeeks: z.enum(['1', '2', '4']),
      openDays: z.string().regex(/^\d{1,2}$/, m.openDaysInvalid),
      remind: z.boolean(),
      audienceAll: z.boolean(),
      audience: z.array(z.object({ kind: AudienceKind, id: z.uuid() })).max(50),
      questions: z.array(question).min(1, m.questionsRequired).max(QUESTIONS_MAX),
    })
    .refine((v) => v.repeats || v.closesOn !== null, {
      path: ['closesOn'],
      message: m.datesRequired,
    })
    .refine((v) => v.repeats || !v.closesOn || v.closesOn >= v.opensOn, {
      path: ['closesOn'],
      message: m.closesBeforeOpens,
    })
    .refine(
      (v) => v.repeats || !v.closesOn || daysBetween(v.opensOn, v.closesOn) <= ONCE_MAX_DAYS,
      {
        path: ['closesOn'],
        message: m.tooLongOpen,
      },
    )
    .refine(
      (v) => {
        if (!v.repeats) return true;
        const days = Number(v.openDays);
        return days >= 1 && days <= OPEN_DAYS_MAX && days < Number(v.repeatWeeks) * 7;
      },
      { path: ['openDays'], message: m.openDaysInvalid },
    )
    .refine((v) => v.audienceAll || v.audience.length > 0, {
      path: ['audience'],
      message: m.audienceRequired,
    });
}
export type SurveyFormValues = z.infer<ReturnType<typeof createSurveyFormSchema>>;
export const SurveyServerSchema = z.object({
  values: createSurveyFormSchema({
    titleRequired: 'title',
    titleTooLong: 'title',
    aboutTooLong: 'about',
    datesRequired: 'dates',
    closesBeforeOpens: 'dates',
    tooLongOpen: 'dates',
    openDaysInvalid: 'days',
    questionsRequired: 'questions',
    questionRequired: 'question',
    questionTooLong: 'question',
    labelTooLong: 'label',
    optionsInvalid: 'options',
    audienceRequired: 'audience',
  }),
  schedule: z.boolean(),
});
export type SurveySaveInput = z.infer<typeof SurveyServerSchema>;

// ---- What the database returns ----

export const MineRowSchema = z
  .object({
    round_id: z.uuid(),
    survey_id: z.uuid(),
    title: z.string(),
    about: z.string(),
    author: z.string(),
    number: z.number().int(),
    repeat_weeks: z.number().int().nullable(),
    opens_on: Day,
    closes_on: Day,
    questions: z.number().int(),
    answered: z.boolean(),
    open: z.boolean(),
  })
  .transform((r): MineItem => ({
    roundId: r.round_id,
    surveyId: r.survey_id,
    title: r.title,
    about: r.about,
    author: r.author,
    number: r.number,
    repeatWeeks: r.repeat_weeks,
    opensOn: r.opens_on,
    closesOn: r.closes_on,
    questions: r.questions,
    answered: r.answered,
    open: r.open,
  }));

export const QuestionRowSchema = z
  .object({
    id: z.uuid(),
    pos: z.number().int(),
    kind: z.enum(QUESTION_KINDS),
    text: z.string(),
    low_label: z.string().nullable(),
    high_label: z.string().nullable(),
    options: z.array(z.string()),
  })
  .transform((r): Question => ({
    id: r.id,
    position: r.pos,
    kind: r.kind,
    text: r.text,
    low: r.low_label,
    high: r.high_label,
    options: r.options,
  }));

export const ManageRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    questions: z.number().int(),
    repeat_weeks: z.number().int().nullable(),
    open_days: z.number().int().nullable(),
    audience_all: z.boolean(),
    audience: Audience,
    state: z.enum(SURVEY_STATES),
    round_id: z.uuid().nullable(),
    round_number: z.number().int().nullable(),
    opens_on: Day,
    closes_on: Day,
    next_opens_on: Day.nullable(),
    answered: z.number().int(),
    invited: z.number().int(),
    stopped: z.boolean(),
    editable: z.boolean(),
    author: z.string(),
  })
  .transform((r): ManageItem => ({
    id: r.id,
    title: r.title,
    questions: r.questions,
    repeatWeeks: r.repeat_weeks,
    openDays: r.open_days,
    audienceAll: r.audience_all,
    audience: r.audience,
    state: r.state,
    roundId: r.round_id,
    roundNumber: r.round_number,
    opensOn: r.opens_on,
    closesOn: r.closes_on,
    nextOpensOn: r.next_opens_on,
    answered: r.answered,
    invited: r.invited,
    stopped: r.stopped,
    editable: r.editable,
    author: r.author,
  }));

export const TemplateRowSchema = TemplateSchema;

export const DetailRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    about: z.string(),
    repeat_weeks: z.number().int().nullable(),
    opens_on: Day,
    closes_on: Day.nullable(),
    open_days: z.number().int().nullable(),
    remind: z.boolean(),
    audience_all: z.boolean(),
    audience: Audience,
    questions: z.array(DraftQuestion),
    draft: z.boolean(),
    editable: z.boolean(),
  })
  .transform((r): SurveyDetail => ({
    id: r.id,
    title: r.title,
    about: r.about,
    repeatWeeks: r.repeat_weeks,
    opensOn: r.opens_on,
    closesOn: r.closes_on,
    openDays: r.open_days,
    remind: r.remind,
    audienceAll: r.audience_all,
    audience: r.audience,
    questions: r.questions,
    draft: r.draft,
    editable: r.editable,
  }));

export const RoundRowSchema = z
  .object({
    round_id: z.uuid(),
    number: z.number().int(),
    opens_on: Day,
    closes_on: Day,
    answered: z.number().int(),
    invited: z.number().int(),
    open: z.boolean(),
    shown: z.boolean(),
    enps: z.number().int().nullable(),
    averages: z.record(z.string(), z.coerce.number()),
  })
  .transform((r): SurveyRound => ({
    roundId: r.round_id,
    number: r.number,
    opensOn: r.opens_on,
    closesOn: r.closes_on,
    answered: r.answered,
    invited: r.invited,
    open: r.open,
    shown: r.shown,
    enps: r.enps,
    averages: r.averages,
  }));

export const ResultRowSchema = z
  .object({
    question_id: z.uuid(),
    pos: z.number().int(),
    kind: z.enum(QUESTION_KINDS),
    text: z.string(),
    low_label: z.string().nullable(),
    high_label: z.string().nullable(),
    options: z.array(z.string()),
    responses: z.number().int(),
    counts: z.array(z.number().int()),
    comments: z.array(z.string()),
  })
  .transform((r): QuestionResult => ({
    questionId: r.question_id,
    position: r.pos,
    kind: r.kind,
    text: r.text,
    low: r.low_label,
    high: r.high_label,
    options: r.options,
    responses: r.responses,
    counts: r.counts,
    comments: r.comments,
  }));

export const ExportRowSchema = z.object({
  answers: z.record(z.string(), z.union([z.number(), z.string(), z.array(z.number())])),
});
