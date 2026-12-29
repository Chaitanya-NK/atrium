import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  DueRowSchema,
  LeavingRowSchema,
  LetterRowSchema,
  MineRowSchema,
  PersonRowSchema,
  SettingsRowSchema,
  SignatoryRowSchema,
  TemplateRowSchema,
  type ApproveLetterInput,
  type ContactInput,
  type MyExit,
  type PersonExit,
  type SaveLetterInput,
  type SaveTemplateInput,
  type TemplatesPage,
} from '../schemas/exits.schema';

const today = () => todayIn(APP_TIME_ZONE);

export const exitsRepository = {
  /** null: not leaving (or not HR: the function refuses first). */
  async person(actorId: string, employeeId: string): Promise<PersonExit | null> {
    const [person] = await callFn('exit_person', [actorId, employeeId], PersonRowSchema);
    if (!person) return null;
    const [letters, signatories, [settings]] = await Promise.all([
      callFn('exit_person_letters', [actorId, employeeId], LetterRowSchema),
      callFn('exit_signatories', [actorId], SignatoryRowSchema),
      callFn('exit_letter_settings_get', [actorId], SettingsRowSchema),
    ]);
    if (!settings) throw new Error('exit_letter_settings_get returned no row');
    return { person, letters, signatories, letterhead: settings.letterhead };
  },

  async templates(actorId: string): Promise<TemplatesPage> {
    const [templates, signatories, [settings]] = await Promise.all([
      callFn('exit_letter_templates_list', [actorId], TemplateRowSchema),
      callFn('exit_signatories', [actorId], SignatoryRowSchema),
      callFn('exit_letter_settings_get', [actorId], SettingsRowSchema),
    ]);
    if (!settings) throw new Error('exit_letter_settings_get returned no row');
    return { templates, signatories, ...settings };
  },

  async mine(actorId: string): Promise<MyExit | null> {
    const [row] = await callFn('exit_mine', [actorId], MineRowSchema);
    return row ?? null;
  },

  async isLeaving(actorId: string): Promise<boolean> {
    const [row] = await callFn('exit_is_leaving_user', [actorId], LeavingRowSchema);
    return row?.leaving ?? false;
  },

  saveLetter(actorId: string, input: SaveLetterInput): Promise<void> {
    const reset = input.body === null;
    return execFn('exit_letter_save', [
      actorId,
      input.employeeId,
      input.kind,
      reset ? null : input.heading,
      reset ? null : input.body,
      input.signatoryId,
    ]);
  },

  /** Whether the letter should go out straight away: approved after the last day began. */
  async approve(actorId: string, input: ApproveLetterInput): Promise<{ due: boolean }> {
    const [row] = await callFn(
      'exit_letter_approve',
      [actorId, input.employeeId, input.kind, input.approve, today()],
      DueRowSchema,
    );
    return { due: row?.due === true };
  },

  saveContact(actorId: string, input: ContactInput): Promise<void> {
    return execFn('exit_contact_save', [actorId, input.employeeId, input.email]);
  },

  saveTemplate(actorId: string, input: SaveTemplateInput): Promise<void> {
    return execFn('exit_letter_template_save', [actorId, input.kind, input.heading, input.body]);
  },

  saveSettings(
    actorId: string,
    input: { companyName: string; address: string; signatoryId: string },
  ): Promise<void> {
    return execFn('exit_letter_settings_save', [
      actorId,
      input.companyName,
      input.address,
      input.signatoryId || null,
    ]);
  },
};
