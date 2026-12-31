import 'server-only';
import { z } from 'zod';
import { callFn, execFn, jsonArg } from '@/server/db/call';
import {
  DetailRowSchema,
  ExportRowSchema,
  ManageRowSchema,
  MineRowSchema,
  QuestionRowSchema,
  ResultRowSchema,
  RoundRowSchema,
  TemplateRowSchema,
  type AnswerInput,
  type SurveySaveInput,
} from '../schemas/surveys.schema';
import { toStoredQuestion } from '../utils/surveys.utils';

export const surveysRepository = {
  async mine(actorId: string, canManage: boolean) {
    return { surveys: await callFn('sv_mine', [actorId], MineRowSchema), canManage };
  },
  async questions(actorId: string, roundId: string) {
    return { questions: await callFn('sv_questions', [actorId, roundId], QuestionRowSchema) };
  },
  async manage(actorId: string) {
    return { surveys: await callFn('sv_list', [actorId], ManageRowSchema) };
  },
  async templates(actorId: string) {
    return { templates: await callFn('sv_templates', [actorId], TemplateRowSchema) };
  },
  async get(actorId: string, id: string) {
    const [survey] = await callFn('sv_get', [actorId, id], DetailRowSchema);
    return { survey: survey ?? null };
  },
  async rounds(actorId: string, surveyId: string) {
    return { rounds: await callFn('sv_rounds', [actorId, surveyId], RoundRowSchema) };
  },
  async results(actorId: string, roundId: string) {
    return { results: await callFn('sv_results', [actorId, roundId], ResultRowSchema) };
  },
  async exportRows(actorId: string, roundId: string) {
    const rows = await callFn('sv_export', [actorId, roundId], ExportRowSchema);
    return { rows: rows.map((r) => r.answers) };
  },
  answer: (actorId: string, input: AnswerInput) =>
    execFn('sv_answer', [
      actorId,
      input.roundId,
      jsonArg(
        input.answers.map((a) => ({
          question_id: a.questionId,
          value: a.value,
          choices: a.choices,
          comment: a.comment,
        })),
      ),
    ]),
  async save(actorId: string, { values: v, schedule }: SurveySaveInput): Promise<string> {
    const [row] = await callFn(
      'sv_save',
      [
        actorId,
        v.id,
        v.title,
        v.about,
        v.repeats ? Number(v.repeatWeeks) : null,
        v.opensOn,
        v.repeats ? null : v.closesOn,
        v.repeats ? Number(v.openDays) : null,
        v.remind,
        v.audienceAll,
        jsonArg(v.audienceAll ? [] : v.audience),
        jsonArg(v.questions.map(toStoredQuestion)),
        schedule,
      ],
      z.object({ id: z.uuid() }),
    );
    if (!row) throw new Error('sv_save returned no row');
    return row.id;
  },
  stop: (actorId: string, id: string) => execFn('sv_stop', [actorId, id]),
  remove: (actorId: string, id: string) => execFn('sv_delete', [actorId, id]),
};
