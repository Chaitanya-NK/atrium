'use client';

import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  NumberInput,
  Select,
  Switch,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import {
  DUE_DAYS_MAX,
  LINKS_FOR_OWNER,
  OWNER_ORDER,
  TASK_HINT_MAX,
  TASK_TITLE_MAX,
} from '../constants/onboarding.constants';
import { OnboardingOwner, type OnboardingLink } from '../enums/onboarding.enums';
import { useDayLabels } from '../hooks/use-day-labels';
import { useRemoveTemplateTask, useSaveTemplateTask } from '../hooks/use-onboarding';
import {
  templateTaskFormSchema,
  type TemplateTask,
  type TemplateTaskFormInput,
} from '../schemas/onboarding.schema';

const NO_LINK = 'none';

const FIELD_RULES = {
  title_invalid: 'title',
  hint_too_long: 'hint',
  owner_not_allowed: 'owner',
  due_out_of_range: 'dueDays',
  link_wrong_owner: 'link',
} as const satisfies Record<string, keyof TemplateTaskFormInput>;

interface TemplateTaskDialogProps {
  /** null: closed. task null: a new task for this template. */
  editing: { departmentId: string | null; templateName: string; task: TemplateTask | null } | null;
  today: string;
  onClose: () => void;
}

/** Add or change a task on the company's or a department's checklist template. */
export function TemplateTaskDialog({ editing, today, onClose }: TemplateTaskDialogProps) {
  return (
    <Dialog open={editing !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="md">
        {editing ? (
          <TaskForm
            key={editing.task?.id ?? 'new'}
            editing={editing}
            today={today}
            onClose={onClose}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function TaskForm({
  editing,
  today,
  onClose,
}: {
  editing: NonNullable<TemplateTaskDialogProps['editing']>;
  today: string;
  onClose: () => void;
}) {
  const t = useTranslations('onboarding.templateTask');
  const to = useTranslations('onboarding.owner');
  const tl = useTranslations('onboarding.link');
  const days = useDayLabels(today);
  const save = useSaveTemplateTask();
  const remove = useRemoveTemplateTask();
  const [failure, setFailure] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const task = editing.task;

  const schema = useMemo(
    () =>
      templateTaskFormSchema({
        titleRequired: t('errors.title_invalid', { max: TASK_TITLE_MAX }),
        titleTooLong: t('errors.title_invalid', { max: TASK_TITLE_MAX }),
        hintTooLong: t('errors.hint_too_long', { max: TASK_HINT_MAX }),
        dueOutOfRange: t('errors.due_out_of_range', { max: DUE_DAYS_MAX }),
      }),
    [t],
  );
  const form = useForm<TemplateTaskFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      taskId: task?.id ?? '',
      departmentId: editing.departmentId ?? '',
      title: task?.title ?? '',
      hint: task?.hint ?? '',
      owner: task?.owner ?? OnboardingOwner.Hr,
      dueDays: task?.dueDays ?? -7,
      joinerSees: task?.joinerSees ?? false,
      link: task?.link ?? '',
    },
  });
  const owner = useWatch({ control: form.control, name: 'owner' });
  const dueDays = useWatch({ control: form.control, name: 'dueDays' });
  const links = LINKS_FOR_OWNER[owner];

  async function onSubmit(values: TemplateTaskFormInput) {
    setFailure(null);
    const result = await save.mutateAsync(values);
    if (!result.ok) {
      const max =
        result.code === 'hint_too_long'
          ? TASK_HINT_MAX
          : result.code === 'due_out_of_range'
            ? DUE_DAYS_MAX
            : TASK_TITLE_MAX;
      const message = t(`errors.${result.code}`, { max });
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    toast.success(t(task ? 'updated' : 'added', { template: editing.templateName }));
    onClose();
  }

  async function onRemove() {
    if (!task) return;
    const result = await remove.mutateAsync({ taskId: task.id });
    if (!result.ok) {
      toast.error(t('errors.not_found'));
      return;
    }
    setConfirming(false);
    toast.success(t('removed', { title: task.title }));
    onClose();
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t(task ? 'editTitle' : 'newTitle', { template: editing.templateName })}
        </DialogTitle>
        <DialogDescription>{t('subtitle')}</DialogDescription>
      </DialogHeader>
      {failure ? (
        <p
          role="alert"
          className="border-danger/40 bg-danger-soft text-danger rounded-xl border px-4 py-3 text-sm"
        >
          {failure}
        </p>
      ) : null}
      <Form form={form} onSubmit={onSubmit}>
        <FormField name="title" label={t('taskTitle')} required>
          {(field) => <Input {...field} maxLength={TASK_TITLE_MAX} autoComplete="off" />}
        </FormField>
        <FormField name="hint" label={t('hint')}>
          {(field) => (
            <Input
              {...field}
              maxLength={TASK_HINT_MAX}
              placeholder={t('hintPlaceholder')}
              autoComplete="off"
            />
          )}
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField name="owner" label={t('owner')} required>
            {(field) => (
              <Select
                aria-label={t('owner')}
                value={field.value}
                onValueChange={(v) => {
                  field.onChange(v);
                  const allowed = LINKS_FOR_OWNER[v as OnboardingOwner];
                  const link = form.getValues('link');
                  if (link && !allowed.includes(link as OnboardingLink)) form.setValue('link', '');
                }}
                options={OWNER_ORDER.map((o) => ({ value: o, label: to(o) }))}
              />
            )}
          </FormField>
          <FormField name="dueDays" label={t('due')} required>
            {(field) => (
              <div className="flex items-center gap-3">
                <NumberInput
                  aria-label={t('due')}
                  value={field.value}
                  onValueChange={field.onChange}
                  min={-DUE_DAYS_MAX}
                  max={DUE_DAYS_MAX}
                />
                <span className="text-muted text-sm whitespace-nowrap">
                  {days.templateDue(dueDays)}
                </span>
              </div>
            )}
          </FormField>
        </div>
        <p className="text-subtle -mt-2 text-xs">{t('dueHint')}</p>
        {links.length > 0 ? (
          <FormField name="link" label={t('link')}>
            {(field) => (
              <Select
                aria-label={t('link')}
                value={field.value || NO_LINK}
                onValueChange={(v) => field.onChange(v === NO_LINK ? '' : v)}
                options={[
                  { value: NO_LINK, label: t('noLink') },
                  ...links.map((l) => ({
                    value: l,
                    label: t('linkOption', { what: l, label: tl(l) }),
                  })),
                ]}
              />
            )}
          </FormField>
        ) : null}
        {owner !== OnboardingOwner.Joiner ? (
          <FormField name="joinerSees">
            {(field) => (
              <Switch
                id={field.id}
                checked={field.value}
                onCheckedChange={field.onChange}
                label={t('joinerSees')}
              />
            )}
          </FormField>
        ) : (
          <p className="text-subtle text-sm">{t('joinerAlwaysSees')}</p>
        )}
        <div className="flex items-center justify-between gap-3">
          {task ? (
            <ConfirmDialog
              trigger={
                <Button variant="ghost" type="button" className="text-danger">
                  {t('remove')}
                </Button>
              }
              title={t('removeTitle', { title: task.title })}
              description={t('removeBody')}
              confirmLabel={t('remove')}
              cancelLabel={t('cancel')}
              tone="destructive"
              open={confirming}
              onOpenChange={setConfirming}
              onConfirm={onRemove}
            />
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <Button variant="ghost" type="button" onClick={onClose}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('saving')} successLabel={t('saved')}>
              {t(task ? 'save' : 'add')}
            </FormSubmit>
          </div>
        </div>
      </Form>
    </>
  );
}
