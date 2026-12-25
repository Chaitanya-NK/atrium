'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  ConfirmDialog,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  SegmentedControl,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { MILESTONE_NAME_MAX } from '../constants/projects.constants';
import { MilestoneStatus } from '../enums/projects.enums';
import { useDeleteMilestone, useSaveMilestone } from '../hooks/use-projects';
import {
  milestoneFormSchema,
  type Milestone,
  type MilestoneFormInput,
} from '../schemas/projects.schema';

const FIELD_RULES = {
  name_invalid: 'name',
  due_required: 'dueDate',
} as const satisfies Record<string, keyof MilestoneFormInput>;

interface MilestoneDialogProps {
  projectId: string;
  /** null: a new milestone. */
  milestone: Milestone | null;
  /** Where a new milestone's due date starts. */
  defaultDue: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Add a milestone, or rename, move, mark done or delete one. */
export function MilestoneDialog({
  projectId,
  milestone,
  defaultDue,
  open,
  onOpenChange,
}: MilestoneDialogProps) {
  const t = useTranslations('projects.milestone');
  const tp = useTranslations('projects.milestoneStatus');
  const locale = useLocale();
  const save = useSaveMilestone();
  const remove = useDeleteMilestone();
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      milestoneFormSchema({
        nameRequired: t('errors.nameRequired'),
        nameTooLong: t('errors.nameTooLong', { max: MILESTONE_NAME_MAX }),
        dueRequired: t('errors.dueRequired'),
      }),
    [t],
  );
  const defaults: MilestoneFormInput = {
    projectId,
    milestoneId: milestone?.id ?? '',
    name: milestone?.name ?? '',
    dueDate: milestone?.dueDate ?? defaultDue,
    status: milestone?.status ?? MilestoneStatus.Upcoming,
  };
  const form = useForm<MilestoneFormInput>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  function handleOpenChange(next: boolean) {
    if (!next) {
      form.reset(defaults);
      setFailure(null);
    }
    onOpenChange(next);
  }

  async function onSubmit(values: MilestoneFormInput) {
    setFailure(null);
    const result = await save.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`);
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    toast.success(
      milestone ? t('saved', { name: values.name }) : t('added', { name: values.name }),
    );
    handleOpenChange(false);
  }

  async function handleDelete() {
    if (!milestone) return;
    const result = await remove.mutateAsync({ projectId, milestoneId: milestone.id });
    if (!result.ok) {
      toast.error(t('deleteFailed'));
      return;
    }
    toast.success(t('deleted', { name: milestone.name }));
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{milestone ? t('editTitle') : t('addTitle')}</DialogTitle>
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
          <FormField name="name" label={t('name')} required>
            {(field) => <Input {...field} maxLength={MILESTONE_NAME_MAX} autoComplete="off" />}
          </FormField>
          <FormField name="dueDate" label={t('due')} required>
            {(field) => (
              <DatePicker
                id={field.id}
                locale={locale}
                placeholder={t('datePlaceholder')}
                value={field.value ? fromDateOnly(field.value) : undefined}
                onValueChange={(date) => field.onChange(toDateOnly(date))}
              />
            )}
          </FormField>
          <FormField name="status" label={t('status')} required>
            {(field) => (
              <SegmentedControl
                aria-label={t('status')}
                defaultValue={MilestoneStatus.Upcoming}
                value={field.value}
                onValueChange={field.onChange}
                options={Object.values(MilestoneStatus).map((s) => ({
                  value: s,
                  label: tp(s),
                }))}
              />
            )}
          </FormField>

          <div className="flex flex-wrap items-center gap-3">
            {milestone ? (
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" type="button" className="text-danger">
                    {t('delete')}
                  </Button>
                }
                title={t('deleteTitle', { name: milestone.name })}
                description={t('deleteBody')}
                confirmLabel={t('deleteConfirm')}
                cancelLabel={t('cancel')}
                tone="destructive"
                onConfirm={handleDelete}
              />
            ) : null}
            <span className="flex-1" />
            <Button variant="ghost" type="button" onClick={() => handleOpenChange(false)}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('saving')} successLabel={t('savedShort')}>
              {milestone ? t('save') : t('add')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
