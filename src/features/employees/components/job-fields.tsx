'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Combobox, DatePicker, Input, Select } from '@kineticui/ui';
import { FormField } from '@kineticui/ui/form';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { EMP_CODE_MAX } from '../constants/employees.constants';
import type { ManagerOption, Named } from '../schemas/employees.schema';

interface JobFieldsProps {
  departments: Named[];
  locations: Named[];
  /** Who can be picked as manager. */
  managers: ManagerOption[];
  empCodeHint?: string;
}

const toSelect = (items: Named[]) => items.map((item) => ({ value: item.id, label: item.name }));

/**
 * Title, department, office, manager, join date and employee ID: the job record's fields, inside a
 * form whose values use these names. Add employee and Edit job both use it.
 */
export function JobFields({ departments, locations, managers, empCodeHint }: JobFieldsProps) {
  const t = useTranslations('employees.form');
  const locale = useLocale();
  const managerOptions = managers.map((m) => ({ value: m.id, label: `${m.name} · ${m.title}` }));

  return (
    <>
      <FormField name="title" label={t('jobTitle')} required>
        {(field) => <Input {...field} autoComplete="off" />}
      </FormField>
      <FormField name="departmentId" label={t('department')} required>
        {(field) => (
          <Select
            id={field.id}
            options={toSelect(departments)}
            value={field.value}
            onValueChange={field.onChange}
            placeholder={t('departmentPlaceholder')}
            invalid={field.invalid}
          />
        )}
      </FormField>
      <FormField name="locationId" label={t('office')} required>
        {(field) => (
          <Select
            id={field.id}
            options={toSelect(locations)}
            value={field.value}
            onValueChange={field.onChange}
            placeholder={t('officePlaceholder')}
            invalid={field.invalid}
          />
        )}
      </FormField>
      <FormField name="managerId" label={t('manager')}>
        {(field) => (
          <Combobox
            aria-label={t('manager')}
            options={managerOptions}
            value={field.value}
            onValueChange={(id) => field.onChange(id)}
            placeholder={t('managerPlaceholder')}
            searchPlaceholder={t('searchPeople')}
            emptyText={t('noPeople')}
          />
        )}
      </FormField>
      <FormField name="joinDate" label={t('joinDate')} description={t('joinDateHint')} required>
        {(field) => (
          <DatePicker
            id={field.id}
            locale={locale}
            placeholder={t('joinDatePlaceholder')}
            value={field.value ? fromDateOnly(field.value) : undefined}
            onValueChange={(date) => field.onChange(toDateOnly(date))}
          />
        )}
      </FormField>
      <FormField name="empCode" label={t('empCode')} description={empCodeHint} required>
        {(field) => (
          <Input
            {...field}
            className="font-mono uppercase"
            maxLength={EMP_CODE_MAX}
            autoComplete="off"
          />
        )}
      </FormField>
    </>
  );
}
