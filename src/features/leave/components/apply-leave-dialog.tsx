'use client';

import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import {
  DateRangePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Select,
  Textarea,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { LEAVE_REASON_MAX } from '../constants/leave.constants';
import {
  createApplyLeaveSchema,
  type ApplyLeaveInput,
  type LeaveType,
} from '../schemas/leave.schema';

interface ApplyLeaveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  types: LeaveType[];
  /** Error message to show from the last submit, if any. */
  submitError: string | null;
  onSubmit: (values: ApplyLeaveInput) => Promise<void>;
}

const EMPTY: ApplyLeaveInput = { leaveTypeId: '', startDate: '', endDate: '', reason: '' };

export function ApplyLeaveDialog({
  open,
  onOpenChange,
  types,
  submitError,
  onSubmit,
}: ApplyLeaveDialogProps) {
  const t = useTranslations('leave.form');
  const locale = useLocale();

  const schema = useMemo(
    () =>
      createApplyLeaveSchema({
        typeRequired: t('validation.typeRequired'),
        datesRequired: t('validation.datesRequired'),
        endBeforeStart: t('validation.endBeforeStart'),
        reasonTooShort: t('validation.reasonTooShort'),
        reasonTooLong: t('validation.reasonTooLong'),
      }),
    [t],
  );

  const form = useForm<ApplyLeaveInput>({ resolver: zodResolver(schema), defaultValues: EMPTY });
  const endDate = useWatch({ control: form.control, name: 'endDate' });

  const typeOptions = types.map((type) => ({
    value: type.id,
    label: type.name,
    description: type.isPaid ? undefined : t('unpaid'),
    icon: <span className="size-2.5 rounded-full" style={{ backgroundColor: type.color }} />,
  }));

  function handleOpenChange(next: boolean) {
    if (!next) form.reset(EMPTY);
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('reasonHint')}</DialogDescription>
        </DialogHeader>

        {submitError ? (
          <p
            role="alert"
            className="border-danger/40 bg-danger-soft text-danger rounded-xl border px-4 py-3 text-sm"
          >
            {submitError}
          </p>
        ) : null}

        <Form form={form} onSubmit={onSubmit}>
          <FormField name="leaveTypeId" label={t('type')} required>
            {(field) => (
              <Select
                id={field.id}
                options={typeOptions}
                value={field.value}
                onValueChange={field.onChange}
                placeholder={t('typePlaceholder')}
                invalid={field.invalid}
              />
            )}
          </FormField>

          <FormField name="startDate" label={t('dates')} required>
            {(field) => (
              <DateRangePicker
                locale={locale}
                presets={[]}
                placeholder={t('datesPlaceholder')}
                value={{
                  from: field.value ? fromDateOnly(field.value) : undefined,
                  to: endDate ? fromDateOnly(endDate) : undefined,
                }}
                onValueChange={(range) => {
                  field.onChange(range.from ? toDateOnly(range.from) : '');
                  form.setValue('endDate', range.to ? toDateOnly(range.to) : '', {
                    shouldValidate: true,
                  });
                }}
              />
            )}
          </FormField>

          <FormField name="reason" label={t('reason')} required>
            {(field) => <Textarea {...field} maxLength={LEAVE_REASON_MAX} showCount />}
          </FormField>

          <FormSubmit pendingLabel={t('submitting')} successLabel={t('submitted')}>
            {t('submit')}
          </FormSubmit>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
