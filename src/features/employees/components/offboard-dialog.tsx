'use client';

import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import {
  Button,
  Combobox,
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
import { AlertTriangleIcon } from '@kineticui/icons';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import {
  DATE_ONLY_TIME_ZONE,
  fromDateOnly,
  parseDateOnly,
  toDateOnly,
  todayIn,
} from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { EXIT_NOTE_MAX, EXIT_REASONS } from '../constants/employees.constants';
import { EmployeeStage, ExitReason } from '../enums/employees.enums';
import { useOffboard } from '../hooks/use-employees';
import {
  offboardSchema,
  type EmployeeDetail,
  type ManagerOption,
  type OffboardInput,
} from '../schemas/employees.schema';

/** Rules the database checks that belong to one field: the message goes under that field. */
const FIELD_RULES = {
  last_day_before_join: 'lastDay',
  note_too_long: 'note',
  reports_need_manager: 'reportsTo',
  manager_not_active: 'reportsTo',
  reports_to_in_team: 'reportsTo',
} as const satisfies Record<string, keyof OffboardInput>;

interface OffboardDialogProps {
  person: EmployeeDetail;
  /** Who could take over the team: joined, not leaving. */
  managers: ManagerOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Schedules someone's exit, or changes a scheduled one. They keep working until the last day. */
export function OffboardDialog({ person, managers, open, onOpenChange }: OffboardDialogProps) {
  const t = useTranslations('employees.offboard');
  const locale = useLocale();
  const format = useFormatter();
  const offboard = useOffboard();
  const [failure, setFailure] = useState<string | null>(null);
  const name = firstName(person.name);
  const changing = person.stage === EmployeeStage.Leaving;
  const reports = person.directReports;

  // Not the leaver, and not one of their own reports (the database checks deeper levels too).
  const takeovers = useMemo(() => {
    const team = new Set(reports.map((r) => r.id));
    return managers
      .filter((m) => m.id !== person.employeeId && !team.has(m.id))
      .map((m) => ({ value: m.id, label: `${m.name} · ${m.title}` }));
  }, [managers, reports, person.employeeId]);

  const schema = useMemo(
    () =>
      offboardSchema({
        lastDayRequired: t('errors.lastDayRequired'),
        noteTooLong: t('errors.noteTooLong', { max: EXIT_NOTE_MAX }),
      }),
    [t],
  );

  // Changing: start from what's scheduled. New: their own manager takes the team, if they can.
  const defaults: OffboardInput = {
    employeeId: person.employeeId,
    lastDay: person.lastWorkingDay ?? '',
    reason: person.exitReason ?? ExitReason.Resigned,
    reportsTo:
      person.exitReportsTo ??
      (takeovers.some((m) => m.value === person.managerId) ? (person.managerId ?? '') : ''),
    note: person.exitNote ?? '',
  };
  const form = useForm<OffboardInput>({ resolver: zodResolver(schema), defaultValues: defaults });
  const [lastDay, reportsTo] = useWatch({ control: form.control, name: ['lastDay', 'reportsTo'] });

  const today = todayIn(APP_TIME_ZONE);
  const past = lastDay !== '' && lastDay < today;
  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const reportNames = format.list(
    reports.map((r) => firstName(r.name)),
    { type: 'conjunction' },
  );
  const takeoverName = managers.find((m) => m.id === reportsTo)?.name;

  function handleOpenChange(next: boolean) {
    if (!next) {
      form.reset(defaults);
      setFailure(null);
    }
    onOpenChange(next);
  }

  async function onSubmit(values: OffboardInput) {
    setFailure(null);
    const result = await offboard.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`, { name, max: EXIT_NOTE_MAX });
      if (result.code in FIELD_RULES) {
        const field = FIELD_RULES[result.code as keyof typeof FIELD_RULES];
        form.setError(field, { message }, { shouldFocus: true });
      } else {
        setFailure(message);
      }
      return;
    }
    if (result.data.exited) toast.success(t('exitedToast', { name: person.name }));
    else toast.success(t('scheduledToast', { name: person.name, date: day(values.lastDay) }));
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {changing ? t('changeTitle', { name: person.name }) : t('title', { name: person.name })}
          </DialogTitle>
          <DialogDescription>{t('subtitle', { name })}</DialogDescription>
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
          <FormField name="lastDay" label={t('lastDay')} required>
            {(field) => (
              <DatePicker
                id={field.id}
                locale={locale}
                placeholder={t('lastDayPlaceholder')}
                value={field.value ? fromDateOnly(field.value) : undefined}
                onValueChange={(date) => field.onChange(toDateOnly(date))}
                disabled={(date) => toDateOnly(date) < person.joinDate}
              />
            )}
          </FormField>

          <FormField name="reason" label={t('reason')} required>
            {(field) => (
              <SegmentedControl
                aria-label={t('reason')}
                options={EXIT_REASONS.map((reason) => ({
                  value: reason,
                  label: t(`reasons.${reason}`),
                }))}
                defaultValue={ExitReason.Resigned}
                value={field.value}
                onValueChange={field.onChange}
              />
            )}
          </FormField>

          {reports.length > 0 ? (
            <FormField
              name="reportsTo"
              label={t('reportsTo', { count: reports.length })}
              description={format.list(
                reports.map((r) => r.name),
                { type: 'conjunction' },
              )}
              required
            >
              {(field) => (
                <Combobox
                  aria-label={t('reportsTo', { count: reports.length })}
                  options={takeovers}
                  value={field.value}
                  onValueChange={(id) => field.onChange(id)}
                  placeholder={t('reportsToPlaceholder')}
                />
              )}
            </FormField>
          ) : null}

          <FormField name="note" label={t('note')} description={t('noteHint')}>
            {(field) => <Textarea {...field} rows={2} maxLength={EXIT_NOTE_MAX} />}
          </FormField>

          {lastDay ? (
            <section className="border-warning/40 bg-warning-soft flex flex-col gap-2 rounded-xl border p-4 text-sm">
              <h3 className="text-warning flex items-center gap-2 font-medium">
                <AlertTriangleIcon size={15} aria-hidden />
                {past
                  ? t('summary.pastTitle', { date: day(lastDay) })
                  : t('summary.title', { date: day(lastDay) })}
              </h3>
              <ul className="text-foreground/90 flex list-disc flex-col gap-1 pl-5">
                <li>{t('summary.signIn')}</li>
                <li>{t('summary.directory')}</li>
                {reports.length > 0 ? (
                  <li>
                    {takeoverName
                      ? t('summary.reports', { names: reportNames, manager: takeoverName })
                      : t('summary.reportsUnchosen', { names: reportNames })}
                  </li>
                ) : null}
                <li>{t('summary.kept')}</li>
              </ul>
              {past ? null : <p className="text-muted text-xs">{t('summary.footer')}</p>}
            </section>
          ) : null}

          <div className="flex justify-end gap-3">
            <Button variant="ghost" type="button" onClick={() => handleOpenChange(false)}>
              {t('cancel')}
            </Button>
            <FormSubmit
              className="bg-danger hover:bg-danger/90 text-white"
              pendingLabel={t('submitting')}
              successLabel={t('submitted')}
            >
              {past ? t('submitNow') : changing ? t('submitChange') : t('submit')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
