'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  Combobox,
  DatePicker,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Switch,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import {
  BriefcaseIcon,
  CheckIcon,
  ChevronLeftIcon,
  ShieldIcon,
  UserIcon,
  type IconComponent,
} from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { ROUTES } from '@/shared/constants/routes';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { NextStepsCard } from '../components/next-steps-card';
import { EMP_CODE_MAX, EXTRA_ROLES } from '../constants/employees.constants';
import { EmployeeStage } from '../enums/employees.enums';
import { useCreateEmployee, useEmployeeFormOptions } from '../hooks/use-employees';
import {
  createEmployeeSchema,
  type CreateEmployeeInput,
  type EmployeeFormOptions,
} from '../schemas/employees.schema';

/** Rules the database checks that belong to one field: the message goes under that field. */
const FIELD_RULES = {
  email_taken: 'email',
  emp_code_taken: 'empCode',
  manager_not_active: 'managerId',
  department_not_found: 'departmentId',
  location_not_found: 'locationId',
} as const satisfies Record<string, keyof CreateEmployeeInput>;

export function AddEmployeeScreen() {
  const t = useTranslations('employees');
  const options = useEmployeeFormOptions();

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <Link
        href={ROUTES.employees}
        className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
      >
        <ChevronLeftIcon size={15} aria-hidden /> {t('form.back')}
      </Link>
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('form.title')}</h1>
        <p className="text-muted mt-1">{t('form.subtitle')}</p>
      </header>

      {options.isPending ? (
        <Skeleton className="h-[560px] rounded-2xl" />
      ) : options.isError ? (
        <EmptyState
          icon={<BriefcaseIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : (
        <AddEmployeeForm options={options.data} />
      )}
    </div>
  );
}

function AddEmployeeForm({ options }: { options: EmployeeFormOptions }) {
  const t = useTranslations('employees.form');
  const tRoles = useTranslations('access.roles');
  const locale = useLocale();
  const router = useRouter();
  const create = useCreateEmployee();
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      createEmployeeSchema({
        nameRequired: t('errors.nameRequired'),
        nameTooLong: t('errors.nameTooLong'),
        emailInvalid: t('errors.emailInvalid'),
        titleRequired: t('errors.titleRequired'),
        titleTooLong: t('errors.titleTooLong'),
        departmentRequired: t('errors.departmentRequired'),
        locationRequired: t('errors.locationRequired'),
        joinDateRequired: t('errors.joinDateRequired'),
        empCodeRequired: t('errors.empCodeRequired'),
        empCodeInvalid: t('errors.empCodeInvalid', { max: EMP_CODE_MAX }),
      }),
    [t],
  );

  const form = useForm<CreateEmployeeInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      email: '',
      title: '',
      departmentId: '',
      locationId: '',
      managerId: '',
      joinDate: '',
      empCode: options.nextEmpCode,
      roles: [],
      sendInvite: true,
    },
  });
  const sendInvite = useWatch({ control: form.control, name: 'sendInvite' });

  const managerOptions = options.managers.map((m) => ({
    value: m.id,
    label: `${m.name} · ${m.title}`,
  }));
  const toSelect = (items: { id: string; name: string }[]) =>
    items.map((item) => ({ value: item.id, label: item.name }));

  async function onSubmit(values: CreateEmployeeInput) {
    setFailure(null);
    const result = await create.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`);
      if (result.code in FIELD_RULES) {
        const field = FIELD_RULES[result.code as keyof typeof FIELD_RULES];
        form.setError(field, { message }, { shouldFocus: true });
      } else {
        setFailure(message);
      }
      return;
    }
    const added = t(`added.${result.data.invite}`, { name: values.name.trim() });
    if (result.data.invite === 'email_failed') toast.warning(added);
    else toast.success(added);
    router.push(`${ROUTES.employees}?tab=${EmployeeStage.Invited}`);
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Form form={form} onSubmit={onSubmit} className="flex flex-col gap-4">
        {failure ? (
          <p
            role="alert"
            className="border-danger/40 bg-danger-soft text-danger rounded-xl border px-4 py-3 text-sm"
          >
            {failure}
          </p>
        ) : null}

        <FormCard icon={UserIcon} title={t('person')}>
          <FormField name="name" label={t('name')} required>
            {(field) => <Input {...field} autoComplete="off" autoFocus />}
          </FormField>
          <FormField name="email" label={t('email')} description={t('emailHint')} required>
            {(field) => <Input {...field} type="email" autoComplete="off" />}
          </FormField>
        </FormCard>

        <FormCard icon={BriefcaseIcon} title={t('job')}>
          <FormField name="title" label={t('jobTitle')} required>
            {(field) => <Input {...field} autoComplete="off" />}
          </FormField>
          <FormField name="departmentId" label={t('department')} required>
            {(field) => (
              <Select
                id={field.id}
                options={toSelect(options.departments)}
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
                options={toSelect(options.locations)}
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
                locale={locale}
                placeholder={t('joinDatePlaceholder')}
                value={field.value ? fromDateOnly(field.value) : undefined}
                onValueChange={(date) => field.onChange(toDateOnly(date))}
              />
            )}
          </FormField>
          <FormField name="empCode" label={t('empCode')} description={t('empCodeHint')} required>
            {(field) => (
              <Input
                {...field}
                className="font-mono uppercase"
                maxLength={EMP_CODE_MAX}
                autoComplete="off"
              />
            )}
          </FormField>
        </FormCard>

        {options.canAssignRoles ? (
          <FormCard icon={ShieldIcon} title={t('access')} wide>
            <p className="text-muted -mt-2 text-sm">{t('accessHint')}</p>
            <FormField name="roles">
              {(field) => {
                const roles = field.value as CreateEmployeeInput['roles'];
                return (
                  <div className="flex flex-wrap gap-2">
                    <span className="border-border text-muted flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs">
                      <CheckIcon size={12} aria-hidden /> {t('employeeAlways')}
                    </span>
                    {EXTRA_ROLES.map((role) => {
                      const on = roles.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            field.onChange(on ? roles.filter((r) => r !== role) : [...roles, role])
                          }
                          className={cn(
                            'flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors',
                            on
                              ? 'border-accent bg-accent text-accent-foreground'
                              : 'border-border bg-surface-raised hover:border-accent/50',
                          )}
                        >
                          {on ? <CheckIcon size={12} aria-hidden /> : null}
                          {tRoles(role)}
                        </button>
                      );
                    })}
                  </div>
                );
              }}
            </FormField>
          </FormCard>
        ) : null}

        <div className="border-border bg-surface flex flex-wrap items-center gap-4 rounded-2xl border p-5">
          <FormField name="sendInvite" className="min-w-[260px] flex-1">
            {(field) => (
              <Switch
                id={field.id}
                checked={field.value}
                onCheckedChange={field.onChange}
                label={t('sendInvite')}
                description={t('sendInviteHint')}
              />
            )}
          </FormField>
          <Button variant="ghost" asChild>
            <Link href={ROUTES.employees}>{t('cancel')}</Link>
          </Button>
          <FormSubmit pendingLabel={t('submitting')} successLabel={t('submitted')}>
            {sendInvite ? t('submitInvite') : t('submit')}
          </FormSubmit>
        </div>
      </Form>

      <NextStepsCard sendInvite={sendInvite} />
    </div>
  );
}

interface FormCardProps {
  icon: IconComponent;
  title: string;
  /** One column instead of two. */
  wide?: boolean;
  children: ReactNode;
}

function FormCard({ icon: Icon, title, wide = false, children }: FormCardProps) {
  return (
    <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Icon size={16} className="text-accent" aria-hidden /> {title}
      </h2>
      <div className={cn('grid gap-4', wide ? '' : 'sm:grid-cols-2')}>{children}</div>
    </section>
  );
}
