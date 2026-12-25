import 'server-only';
import { z } from 'zod';
import { callFn, execFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  BoardRowRowSchema,
  ChecklistRowSchema,
  ChecklistTaskRowSchema,
  MyTaskRowSchema,
  TaskIdRowSchema,
  TemplateListRowSchema,
  TemplateTaskRowSchema,
  ViewerRowSchema,
  type AddTaskFormValues,
  type BoardRow,
  type Checklist,
  type MyTask,
  type OnboardingViewer,
  type RemoveTaskInput,
  type SetBuddyInput,
  type SetDoneInput,
  type Template,
  type TemplateRemoveInput,
  type TemplateTaskFormValues,
} from '../schemas/onboarding.schema';

const today = () => todayIn(APP_TIME_ZONE);

export const onboardingRepository = {
  async viewer(actorId: string): Promise<OnboardingViewer> {
    const [row] = await callFn('onboarding_viewer', [actorId, today()], ViewerRowSchema);
    if (!row) throw new Error('onboarding_viewer returned no row');
    return row;
  },

  /** null: not HR (the route answers 404). */
  async board(actorId: string): Promise<BoardRow[] | null> {
    const viewer = await this.viewer(actorId);
    if (!viewer.canManage) return null;
    return callFn('onboarding_board', [actorId, today()], BoardRowRowSchema);
  },

  mine(actorId: string): Promise<MyTask[]> {
    return callFn('onboarding_my_tasks', [actorId, today()], MyTaskRowSchema);
  },

  /** null: no such checklist, or not HR. */
  async checklist(actorId: string, onboardingId: string): Promise<Checklist | null> {
    const [row] = await callFn(
      'onboarding_get',
      [actorId, onboardingId, today()],
      ChecklistRowSchema,
    );
    if (!row) return null;
    const tasks = await callFn(
      'onboarding_task_list',
      [actorId, onboardingId],
      ChecklistTaskRowSchema,
    );
    return {
      id: row.id,
      employeeId: row.employee_id,
      person: row.person,
      email: row.email,
      department: row.department,
      location: row.location,
      manager: row.manager,
      buddy: row.buddy,
      hr: row.hr,
      startDate: row.start_date,
      stage: row.stage,
      tasks,
    };
  },

  /** null: not HR. The company's template first, then every department's. */
  async templates(actorId: string): Promise<Template[] | null> {
    const viewer = await this.viewer(actorId);
    if (!viewer.canManage) return null;
    const list = await callFn('onboarding_template_list', [actorId], TemplateListRowSchema);
    return Promise.all(
      list.map(async (t) => ({
        departmentId: t.department_id,
        name: t.name,
        tasks: await callFn(
          'onboarding_template_tasks',
          [actorId, t.department_id],
          TemplateTaskRowSchema,
        ),
      })),
    );
  },

  /** Returns the checklist the task is on. */
  async setDone(actorId: string, input: SetDoneInput): Promise<{ onboardingId: string }> {
    const [row] = await callFn(
      'onboarding_set_done',
      [actorId, input.taskId, input.done],
      z.object({ onboarding_id: z.uuid() }),
    );
    if (!row) throw new Error('onboarding_set_done returned no row');
    return { onboardingId: row.onboarding_id };
  },

  async addTask(actorId: string, input: AddTaskFormValues): Promise<{ taskId: string }> {
    const [row] = await callFn(
      'onboarding_add_task',
      [
        actorId,
        input.onboardingId,
        input.title,
        input.hint || null,
        input.owner,
        input.dueDate,
        input.joinerSees,
      ],
      TaskIdRowSchema,
    );
    if (!row) throw new Error('onboarding_add_task returned no row');
    return { taskId: row.task_id };
  },

  removeTask(actorId: string, input: RemoveTaskInput): Promise<void> {
    return execFn('onboarding_remove_task', [actorId, input.taskId]);
  },

  setBuddy(actorId: string, input: SetBuddyInput): Promise<void> {
    return execFn('onboarding_set_buddy', [actorId, input.onboardingId, input.buddyId || null]);
  },

  async saveTemplateTask(
    actorId: string,
    input: TemplateTaskFormValues,
  ): Promise<{ taskId: string }> {
    const [row] = await callFn(
      'onboarding_template_save',
      [
        actorId,
        input.taskId || null,
        input.departmentId || null,
        input.title,
        input.hint || null,
        input.owner,
        input.dueDays,
        input.joinerSees,
        input.link || null,
      ],
      TaskIdRowSchema,
    );
    if (!row) throw new Error('onboarding_template_save returned no row');
    return { taskId: row.task_id };
  },

  removeTemplateTask(actorId: string, input: TemplateRemoveInput): Promise<void> {
    return execFn('onboarding_template_remove', [actorId, input.taskId]);
  },
};
