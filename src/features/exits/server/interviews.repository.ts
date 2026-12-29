import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  HrInterviewRowSchema,
  InsightsRowSchema,
  InsightsSchema,
  MineInterviewRowSchema,
  type HrInterview,
  type Insights,
  type InterviewFormValues,
  type MyInterviewPage,
  type SaveNotesInput,
} from '../schemas/interviews.schema';

const today = () => todayIn(APP_TIME_ZONE);

export const interviewsRepository = {
  async mine(actorId: string): Promise<MyInterviewPage> {
    const [row] = await callFn('exit_interview_mine', [actorId], MineInterviewRowSchema);
    return { leaving: row ?? null };
  },

  /** null: they aren't leaving. */
  async forPerson(actorId: string, employeeId: string): Promise<HrInterview | null> {
    const [row] = await callFn(
      'exit_interview_for',
      [actorId, employeeId, today()],
      HrInterviewRowSchema,
    );
    return row ?? null;
  },

  async insights(actorId: string, asCeo: boolean): Promise<Insights> {
    const [row] = await callFn('exit_insights', [actorId, today(), asCeo], InsightsRowSchema);
    return InsightsSchema.parse(row?.data);
  },

  save(actorId: string, input: InterviewFormValues): Promise<void> {
    return execFn('exit_interview_save', [
      actorId,
      input.mainReason,
      input.ratings.manager,
      input.ratings.growth,
      input.ratings.pay,
      input.ratings.balance,
      input.ratings.team,
      input.workAgain,
      input.recommend,
      input.changeText,
      input.rightText,
    ]);
  },

  saveNotes(actorId: string, input: SaveNotesInput): Promise<void> {
    return execFn('exit_notes_save', [actorId, input.employeeId, input.notes, input.regretted]);
  },
};
