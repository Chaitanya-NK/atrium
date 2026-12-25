'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Button, DatePicker, toast } from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { PencilIcon } from '@kineticui/icons';
import {
  DATE_ONLY_TIME_ZONE,
  fromDateOnly,
  fullYearsBetween,
  parseDateOnly,
  toDateOnly,
} from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { EmployeeStage } from '../enums/employees.enums';
import { useUpdateJob } from '../hooks/use-employees';
import {
  updateJobSchema,
  type EmployeeDetail,
  type EmployeeFormOptions,
  type ManagerOption,
  type UpdateJobInput,
} from '../schemas/employees.schema';
import { JobFields } from './job-fields';
import { StageBadge } from './stage-badge';

/** Rules the database checks that belong to one field: the message goes under that field. */
const FIELD_RULES = {
  emp_code_taken: 'empCode',
  manager_self: 'managerId',
  manager_not_active: 'managerId',
  manager_cycle: 'managerId',
  department_not_found: 'departmentId',
  location_not_found: 'locationId',
  birth_date_invalid: 'birthDate',
} as const satisfies Record<string, keyof UpdateJobInput>;

interface JobDetailsCardProps {
  person: EmployeeDetail;
  options: EmployeeFormOptions;
  now: Date;
}

/** The job record: read it, or (HR) edit it in place. Exited people's records are frozen. */
export function JobDetailsCard({ person, options, now }: JobDetailsCardProps) {
  const t = useTranslations('employees.admin');
  const [editing, setEditing] = useState(false);
  const canEdit = person.stage !== EmployeeStage.Exited;

  return (
    <section className="border-border bg-surface flex flex-col gap-5 rounded-2xl border p-6">
      <div className="flex items-center gap-3">
        <h2 className="text-base font-semibold">{t('jobDetails')}</h2>
        {canEdit && !editing ? (
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => setEditing(true)}>
            <PencilIcon size={14} aria-hidden /> {t('edit')}
          </Button>
        ) : null}
      </div>
      {!canEdit ? (
        <p className="text-muted text-sm">{t('exitedNote', { name: firstName(person.name) })}</p>
      ) : null}
      {editing ? (
        <JobEditForm person={person} options={options} onDone={() => setEditing(false)} />
      ) : (
        <JobDetailsView person={person} now={now} />
      )}
    </section>
  );
}

function JobDetailsView({ person, now }: { person: EmployeeDetail; now: Date }) {
  const t = useTranslations('employees.admin');
  const format = useFormatter();
  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const years = fullYearsBetween(person.joinDate, toDateOnly(now));

  const rows = [
    { label: t('fields.title'), value: person.title },
    { label: t('fields.department'), value: person.department },
    { label: t('fields.office'), value: person.location },
    {
      label: t('fields.manager'),
      value: person.managerName
        ? [person.managerName, person.managerTitle].filter(Boolean).join(' · ')
        : t('noManager'),
    },
    {
      label: t('fields.joinDate'),
      value:
        years >= 0 ? `${day(person.joinDate)} · ${t('tenure', { years })}` : day(person.joinDate),
    },
    { label: t('fields.empCode'), value: person.empCode, mono: true },
    { label: t('fields.birthday'), value: person.birthDate ? day(person.birthDate) : t('notSet') },
  ];

  return (
    <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col gap-1">
          <dt className="text-subtle text-xs">{row.label}</dt>
          <dd className={row.mono ? 'font-mono text-sm' : 'text-sm'}>{row.value}</dd>
        </div>
      ))}
      <div className="flex flex-col items-start gap-1">
        <dt className="text-subtle text-xs">{t('fields.employment')}</dt>
        <dd>
          <StageBadge stage={person.stage} />
        </dd>
      </div>
    </dl>
  );
}

interface JobEditFormProps {
  person: EmployeeDetail;
  options: EmployeeFormOptions;
  onDone: () => void;
}

function JobEditForm({ person, options, onDone }: JobEditFormProps) {
  const t = useTranslations('employees');
  const locale = useLocale();
  const update = useUpdateJob();
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      updateJobSchema({
        titleRequired: t('form.errors.titleRequired'),
        titleTooLong: t('form.errors.titleTooLong'),
        departmentRequired: t('form.errors.departmentRequired'),
        locationRequired: t('form.errors.locationRequired'),
        joinDateRequired: t('form.errors.joinDateRequired'),
        empCodeRequired: t('form.errors.empCodeRequired'),
        empCodeInvalid: t('form.errors.empCodeInvalid', { max: 20 }),
        birthDateInvalid: t('admin.errors.birthDateInvalid'),
      }),
    [t],
  );

  const form = useForm<UpdateJobInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      employeeId: person.employeeId,
      title: person.title,
      departmentId: person.departmentId,
      locationId: person.locationId,
      managerId: person.managerId ?? '',
      joinDate: person.joinDate,
      empCode: person.empCode,
      birthDate: person.birthDate ?? '',
    },
  });

  // Nobody manages themselves. Their current manager stays pickable even if they're now leaving.
  const managers = useMemo<ManagerOption[]>(() => {
    const list = options.managers.filter((m) => m.id !== person.employeeId);
    if (person.managerId && !list.some((m) => m.id === person.managerId)) {
      list.unshift({
        id: person.managerId,
        name: person.managerName ?? '',
        title: person.managerTitle ?? '',
      });
    }
    return list;
  }, [options.managers, person]);

  async function onSubmit(values: UpdateJobInput) {
    setFailure(null);
    const result = await update.mutateAsync(values);
    if (!result.ok) {
      const managerName = managers.find((m) => m.id === values.managerId)?.name ?? '';
      const message = t(`admin.errors.${result.code}`, {
        manager: firstName(managerName),
        name: firstName(person.name),
      });
      if (result.code in FIELD_RULES) {
        const field = FIELD_RULES[result.code as keyof typeof FIELD_RULES];
        form.setError(field, { message }, { shouldFocus: true });
      } else {
        setFailure(message);
      }
      return;
    }
    if (result.data.changed === 0) toast.info(t('admin.noChanges'));
    else toast.success(t('admin.savedToast', { name: firstName(person.name) }));
    onDone();
  }

  return (
    <Form form={form} onSubmit={onSubmit} className="flex flex-col gap-5">
      {failure ? (
        <p
          role="alert"
          className="border-danger/40 bg-danger-soft text-danger rounded-xl border px-4 py-3 text-sm"
        >
          {failure}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <JobFields
          departments={options.departments}
          locations={options.locations}
          managers={managers}
          empCodeHint={t('admin.empCodeHint')}
        />
        <FormField
          name="birthDate"
          label={t('admin.fields.birthday')}
          description={t('admin.birthdayHint')}
        >
          {(field) => (
            <DatePicker
              id={field.id}
              locale={locale}
              placeholder={t('admin.birthdayPlaceholder')}
              value={field.value ? fromDateOnly(field.value) : undefined}
              onValueChange={(date) => field.onChange(toDateOnly(date))}
              disabled={(date) => date > new Date()}
            />
          )}
        </FormField>
      </div>
      <div className="flex justify-end gap-3">
        <Button variant="ghost" type="button" onClick={onDone}>
          {t('admin.cancel')}
        </Button>
        <FormSubmit pendingLabel={t('admin.saving')} successLabel={t('admin.saved')}>
          {t('admin.save')}
        </FormSubmit>
      </div>
    </Form>
  );
}
