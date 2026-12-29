import { z } from 'zod';
import { INTERVIEW_TEXT_MAX, NOTES_MAX } from '../constants/exits.constants';
import { ExitAnswer, ExitMainReason, InsightsViewer, RatingArea } from '../enums/exits.enums';

const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);
const Rating = z.number().int().min(1).max(5);
const Avg = z.union([z.number(), z.string().transform(Number)]).nullable();

export const RatingsSchema = z.object({
  manager: Rating,
  growth: Rating,
  pay: Rating,
  balance: Rating,
  team: Rating,
});
export type Ratings = z.infer<typeof RatingsSchema>;

export const InterviewSchema = z.object({
  mainReason: z.enum(ExitMainReason),
  ratings: RatingsSchema,
  workAgain: z.enum(ExitAnswer),
  recommend: z.enum(ExitAnswer),
  changeText: z.string().nullable(),
  rightText: z.string().nullable(),
  submittedAt: z.iso.datetime({ offset: true }),
});
export type Interview = z.infer<typeof InterviewSchema>;

/** The leaver's own: null interview means not answered yet; null overall means not leaving. */
export const MyInterviewSchema = z.object({ interview: InterviewSchema.nullable() });
export const MyInterviewPageSchema = z.object({ leaving: MyInterviewSchema.nullable() });
export type MyInterviewPage = z.infer<typeof MyInterviewPageSchema>;

export const HrInterviewSchema = z.object({
  interview: InterviewSchema.nullable(),
  notes: z.string().nullable(),
  regretted: z.boolean(),
  notesBy: z.string().nullable(),
  notesAt: z.iso.datetime({ offset: true }).nullable(),
  /** The company's averages over the last 12 months. */
  averages: z.record(z.enum(RatingArea), z.number().nullable()),
});
export type HrInterview = z.infer<typeof HrInterviewSchema>;

export const InsightsSchema = z.object({
  viewer: z.enum(InsightsViewer),
  from: z.iso.date(),
  to: z.iso.date(),
  left: z.number().int(),
  regretted: z.number().int(),
  answered: z.number().int(),
  headcount: z.number().int(),
  workAgain: z.record(z.enum(ExitAnswer), z.number().int()),
  reasons: z.array(z.object({ reason: z.enum(ExitMainReason), count: z.number().int() })),
  ratings: z.array(
    z.object({
      area: z.enum(RatingArea),
      now: z.number().nullable(),
      before: z.number().nullable(),
    }),
  ),
  departments: z.array(
    z.object({
      department: z.string(),
      left: z.number().int(),
      headcount: z.number().int(),
      topReason: z.enum(ExitMainReason).nullable(),
    }),
  ),
  quarters: z.array(
    z.object({ start: z.iso.date(), left: z.number().int(), regretted: z.number().int() }),
  ),
  quotes: z.array(
    z.object({
      name: z.string(),
      department: z.string(),
      day: z.iso.date(),
      reason: z.enum(ExitMainReason).nullable(),
      change: z.string().nullable(),
      right: z.string().nullable(),
    }),
  ),
});
export type Insights = z.infer<typeof InsightsSchema>;

// ---- What the browser sends ----

export const InsightsQuerySchema = z.object({ view: z.enum(['ceo']).optional() });

export function interviewFormSchema(m: { required: string; textTooLong: string }) {
  return z.object({
    mainReason: z.enum(ExitMainReason, { error: m.required }),
    ratings: z.object({
      manager: z.number({ error: m.required }).int().min(1, m.required).max(5),
      growth: z.number({ error: m.required }).int().min(1, m.required).max(5),
      pay: z.number({ error: m.required }).int().min(1, m.required).max(5),
      balance: z.number({ error: m.required }).int().min(1, m.required).max(5),
      team: z.number({ error: m.required }).int().min(1, m.required).max(5),
    }),
    workAgain: z.enum(ExitAnswer, { error: m.required }),
    recommend: z.enum(ExitAnswer, { error: m.required }),
    changeText: z.string().trim().max(INTERVIEW_TEXT_MAX, m.textTooLong),
    rightText: z.string().trim().max(INTERVIEW_TEXT_MAX, m.textTooLong),
  });
}
export type InterviewFormInput = z.input<ReturnType<typeof interviewFormSchema>>;
export type InterviewFormValues = z.output<ReturnType<typeof interviewFormSchema>>;
export const SaveInterviewSchema = interviewFormSchema({ required: '', textTooLong: '' });

export const SaveNotesSchema = z.object({
  employeeId: z.uuid(),
  notes: z.string().trim().max(NOTES_MAX),
  regretted: z.boolean(),
});
export type SaveNotesInput = z.infer<typeof SaveNotesSchema>;

// ---- What the database returns ----

const InterviewColumns = z.object({
  answered: z.boolean(),
  main_reason: z.enum(ExitMainReason).nullable(),
  rating_manager: z.number().nullable(),
  rating_growth: z.number().nullable(),
  rating_pay: z.number().nullable(),
  rating_balance: z.number().nullable(),
  rating_team: z.number().nullable(),
  work_again: z.enum(ExitAnswer).nullable(),
  recommend: z.enum(ExitAnswer).nullable(),
  change_text: z.string().nullable(),
  right_text: z.string().nullable(),
  submitted_at: Time.nullable(),
});
type InterviewColumns = z.infer<typeof InterviewColumns>;

function toInterview(r: InterviewColumns): Interview | null {
  if (!r.answered) return null;
  return InterviewSchema.parse({
    mainReason: r.main_reason,
    ratings: {
      manager: r.rating_manager,
      growth: r.rating_growth,
      pay: r.rating_pay,
      balance: r.rating_balance,
      team: r.rating_team,
    },
    workAgain: r.work_again,
    recommend: r.recommend,
    changeText: r.change_text,
    rightText: r.right_text,
    submittedAt: r.submitted_at,
  });
}

export const MineInterviewRowSchema = InterviewColumns.transform((r) => ({
  interview: toInterview(r),
}));

export const HrInterviewRowSchema = InterviewColumns.and(
  z.object({
    notes: z.string().nullable(),
    regretted: z.boolean(),
    notes_by: z.string().nullable(),
    notes_at: Time.nullable(),
    avg_manager: Avg,
    avg_growth: Avg,
    avg_pay: Avg,
    avg_balance: Avg,
    avg_team: Avg,
  }),
).transform((r): HrInterview => ({
  interview: toInterview(r),
  notes: r.notes,
  regretted: r.regretted,
  notesBy: r.notes_by,
  notesAt: r.notes_at,
  averages: {
    manager: r.avg_manager,
    growth: r.avg_growth,
    pay: r.avg_pay,
    balance: r.avg_balance,
    team: r.avg_team,
  },
}));

export const InsightsRowSchema = z.object({ data: z.unknown() });
export const DueInterviewRowSchema = z.object({ due: z.boolean() });
