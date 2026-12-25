'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import {
  Button,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  SegmentedControl,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import {
  addDaysToDateOnly,
  DATE_ONLY_TIME_ZONE,
  fromDateOnly,
  parseDateOnly,
  toDateOnly,
} from '@/shared/utils/date.utils';
import { FIX_REASON_MAX, FIX_WINDOW_DAYS } from '../constants/attendance.constants';
import { WorkMode } from '../enums/attendance.enums';
import { useRequestFix } from '../hooks/use-attendance';
import {
  fixRequestSchema,
  type FixRequestInput,
  type MonthDay,
} from '../schemas/attendance.schema';
import { clockTime } from '../utils/attendance.utils';
import { TimeField } from './time-field';

const FIELD_RULES = {
  day_in_future: 'day',
  too_old: 'day',
  before_joining: 'day',
  already_pending: 'day',
  times_invalid: 'clockOut',
  times_in_future: 'clockOut',
  reason_required: 'reason',
} as const satisfies Record<string, keyof FixRequestInput>;

interface FixRequestDialogProps {
  /** The day to fix, prefilled from what's recorded; null: closed. */
  day: MonthDay | null;
  today: string;
  managerName: string | null;
  onClose: () => void;
}

/**
 * Ask to set a past day's times. Goes to your manager, like a leave request.
 * Give it a `key` of the day: a different day starts a fresh form from what that day has.
 */
export function FixRequestDialog({ day, today, managerName, onClose }: FixRequestDialogProps) {
  const t = useTranslations('attendance.fix');
  const locale = useLocale();
  const format = useFormatter();
  const request = useRequestFix();
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      fixRequestSchema({
        dayRequired: t('errors.dayRequired'),
        timeRequired: t('errors.timeRequired'),
        outAfterIn: t('errors.outAfterIn'),
        reasonRequired: t('errors.reasonRequired'),
        reasonTooLong: t('errors.reasonTooLong', { max: FIX_REASON_MAX }),
      }),
    [t],
  );
  const defaultsFor = (d: MonthDay | null): FixRequestInput => ({
    day: d?.day ?? today,
    clockIn: d?.clockIn ? clockTime(d.clockIn, APP_TIME_ZONE) : '09:30',
    clockOut: d?.clockOut ? clockTime(d.clockOut, APP_TIME_ZONE) : '18:30',
    mode: d?.mode ?? WorkMode.Office,
    reason: '',
  });
  const form = useForm<FixRequestInput>({
    resolver: zodResolver(schema),
    defaultValues: defaultsFor(day),
  });

  async function onSubmit(values: FixRequestInput) {
    setFailure(null);
    const result = await request.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`, { days: FIX_WINDOW_DAYS });
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    toast.success(managerName ? t('sentTo', { name: managerName }) : t('sent'));
    onClose();
  }

  const earliest = addDaysToDateOnly(today, -FIX_WINDOW_DAYS);

  const dayLabel = day
    ? format.dateTime(parseDateOnly(day.day), {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: DATE_ONLY_TIME_ZONE,
      })
    : '';

  return (
    <Dialog open={day !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('title', { day: dayLabel })}</DialogTitle>
          <DialogDescription>
            {managerName ? t('subtitle', { name: managerName }) : t('subtitleHr')}
          </DialogDescription>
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
          <FormField name="day" label={t('day')} required>
            {(field) => (
              <DatePicker
                id={field.id}
                locale={locale}
                placeholder={t('dayPlaceholder')}
                value={field.value ? fromDateOnly(field.value) : undefined}
                onValueChange={(date) => field.onChange(toDateOnly(date))}
                // Only days that can be fixed: today and up to the window back.
                disabled={(date) => {
                  const value = toDateOnly(date);
                  return value > today || value < earliest;
                }}
              />
            )}
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField name="clockIn" label={t('clockIn')} required>
              {(field) => (
                <TimeField
                  aria-label={t('clockIn')}
                  value={field.value}
                  onChange={field.onChange}
                  invalid={field.invalid}
                />
              )}
            </FormField>
            <FormField name="clockOut" label={t('clockOut')} required>
              {(field) => (
                <TimeField
                  aria-label={t('clockOut')}
                  value={field.value}
                  onChange={field.onChange}
                  invalid={field.invalid}
                />
              )}
            </FormField>
          </div>
          <FormField name="mode" label={t('where')}>
            {(field) => (
              <SegmentedControl
                aria-label={t('where')}
                defaultValue={WorkMode.Office}
                value={field.value}
                onValueChange={field.onChange}
                options={[
                  { value: WorkMode.Office, label: t('office') },
                  { value: WorkMode.Remote, label: t('remote') },
                ]}
                className="self-start"
              />
            )}
          </FormField>
          <FormField name="reason" label={t('reason')} required>
            {(field) => (
              <Textarea
                {...field}
                rows={2}
                maxLength={FIX_REASON_MAX}
                placeholder={t('reasonPlaceholder')}
              />
            )}
          </FormField>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" type="button" onClick={onClose}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('sending')} successLabel={t('sentShort')}>
              {t('submit')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
