'use client';

import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  Switch,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { TASK_HINT_MAX, TASK_TITLE_MAX } from '../constants/onboarding.constants';
import { OnboardingOwner } from '../enums/onboarding.enums';
import { useAddTask } from '../hooks/use-onboarding';
import { addTaskFormSchema, type AddTaskFormInput } from '../schemas/onboarding.schema';

const FIELD_RULES = {
  title_invalid: 'title',
  hint_too_long: 'hint',
  owner_not_allowed: 'owner',
  date_required: 'dueDate',
  due_out_of_range: 'dueDate',
} as const satisfies Record<string, keyof AddTaskFormInput>;

interface AddTaskDialogProps {
  onboardingId: string;
  joinerName: string;
  startDate: string;
  /** Who the viewer may give it to: HR anyone, a manager themselves, the buddy or the joiner. */
  owners: readonly OnboardingOwner[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A task just for one joiner, on top of their checklist. */
export function AddTaskDialog({
  onboardingId,
  joinerName,
  startDate,
  owners,
  open,
  onOpenChange,
}: AddTaskDialogProps) {
  const t = useTranslations('onboarding.addTask');
  const to = useTranslations('onboarding.owner');
  const locale = useLocale();
  const add = useAddTask();
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      addTaskFormSchema({
        titleRequired: t('errors.title_invalid', { max: TASK_TITLE_MAX }),
        titleTooLong: t('errors.title_invalid', { max: TASK_TITLE_MAX }),
        hintTooLong: t('errors.hint_too_long', { max: TASK_HINT_MAX }),
        dateRequired: t('errors.date_required'),
      }),
    [t],
  );
  const form = useForm<AddTaskFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      onboardingId,
      title: '',
      hint: '',
      owner: owners[0] ?? OnboardingOwner.Manager,
      dueDate: startDate,
      joinerSees: false,
    },
  });
  const owner = useWatch({ control: form.control, name: 'owner' });

  function close() {
    form.reset();
    setFailure(null);
    onOpenChange(false);
  }

  async function onSubmit(values: AddTaskFormInput) {
    setFailure(null);
    const result = await add.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`, {
        max: result.code === 'hint_too_long' ? TASK_HINT_MAX : TASK_TITLE_MAX,
      });
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    toast.success(t('done', { name: joinerName }));
    close();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('title', { name: joinerName })}</DialogTitle>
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
            {(field) => (
              <Input
                {...field}
                maxLength={TASK_TITLE_MAX}
                placeholder={t('titlePlaceholder')}
                autoComplete="off"
              />
            )}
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
                  onValueChange={(v) => field.onChange(v)}
                  options={owners.map((o) => ({ value: o, label: to(o) }))}
                />
              )}
            </FormField>
            <FormField name="dueDate" label={t('due')} required>
              {(field) => (
                <DatePicker
                  id={field.id}
                  locale={locale}
                  placeholder={t('datePlaceholder')}
                  value={field.value ? fromDateOnly(field.value) : undefined}
                  onValueChange={(d) => field.onChange(d ? toDateOnly(d) : '')}
                />
              )}
            </FormField>
          </div>
          {owner !== OnboardingOwner.Joiner ? (
            <FormField name="joinerSees">
              {(field) => (
                <Switch
                  id={field.id}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  label={t('joinerSees', { name: joinerName.split(' ')[0] ?? joinerName })}
                />
              )}
            </FormField>
          ) : null}
          <div className="flex justify-end gap-3">
            <Button variant="ghost" type="button" onClick={close}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('saving')} successLabel={t('saved')}>
              {t('submit')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
