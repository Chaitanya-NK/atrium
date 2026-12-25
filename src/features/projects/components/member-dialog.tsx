'use client';

import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  Combobox,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  NumberInput,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import {
  ALLOCATION_DEFAULT,
  ALLOCATION_MAX,
  ALLOCATION_MIN,
  ALLOCATION_STEP,
  FULL_WEEK,
  MEMBER_ROLE_MAX,
} from '../constants/projects.constants';
import { useProjectCandidates, useSaveMember } from '../hooks/use-projects';
import {
  memberFormSchema,
  type MemberFormInput,
  type ProjectDetail,
  type ProjectMember,
} from '../schemas/projects.schema';
import { weekWith } from '../utils/projects.utils';

/** Rules the database checks that belong to one field: the message goes under that field. */
const FIELD_RULES = {
  role_invalid: 'role',
  allocation_invalid: 'allocation',
  employee_not_active: 'employeeId',
  joined_on_required: 'joinedOn',
} as const satisfies Record<string, keyof MemberFormInput>;

interface MemberDialogProps {
  project: ProjectDetail;
  /** null: add someone. */
  member: ProjectMember | null;
  today: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Add someone to a project, or change a member's role and share. Shows what their week adds
 * up to with this share, and warns over a full week without refusing.
 */
export function MemberDialog({ project, member, today, open, onOpenChange }: MemberDialogProps) {
  const t = useTranslations('projects.member');
  const locale = useLocale();
  const save = useSaveMember();
  const candidates = useProjectCandidates(open);
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      memberFormSchema({
        personRequired: t('errors.personRequired'),
        roleRequired: t('errors.roleRequired'),
        roleTooLong: t('errors.roleTooLong', { max: MEMBER_ROLE_MAX }),
        allocationInvalid: t('errors.allocationInvalid'),
        joinedRequired: t('errors.joinedRequired'),
      }),
    [t],
  );
  const defaults: MemberFormInput = {
    projectId: project.id,
    employeeId: member?.id ?? '',
    role: member?.role ?? '',
    allocation: member?.allocation ?? ALLOCATION_DEFAULT,
    joinedOn: member?.joinedOn ?? (today > project.startDate ? today : project.startDate),
  };
  const form = useForm<MemberFormInput>({ resolver: zodResolver(schema), defaultValues: defaults });
  const [employeeId, allocation] = useWatch({
    control: form.control,
    name: ['employeeId', 'allocation'],
  });

  const people = candidates.data?.people ?? [];
  const onTeam = new Set(project.members.map((m) => m.id));
  const options = people
    .filter((p) => !onTeam.has(p.id))
    .map((p) => ({
      value: p.id,
      label: t('personOption', { name: p.name, total: p.totalAllocation }),
    }));

  const person = people.find((p) => p.id === employeeId);
  const week = person ? weekWith(person.projects, project, allocation) : null;
  const over = week !== null && week.total > FULL_WEEK;
  const name = member?.name ?? person?.name ?? '';

  function handleOpenChange(next: boolean) {
    if (!next) {
      form.reset(defaults);
      setFailure(null);
    }
    onOpenChange(next);
  }

  async function onSubmit(values: MemberFormInput) {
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
    const total = result.data.totalAllocation;
    if (member) toast.success(t('saved', { name }));
    else if (total > FULL_WEEK) toast.warning(t('addedOver', { name, total }));
    else toast.success(t('added', { name }));
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {member
              ? t('editTitle', { name: member.name, project: project.name })
              : t('addTitle', { project: project.name })}
          </DialogTitle>
          <DialogDescription>{member ? t('editSubtitle') : t('addSubtitle')}</DialogDescription>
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
          {member ? null : (
            <FormField name="employeeId" label={t('person')} required>
              {(field) => (
                <Combobox
                  aria-label={t('person')}
                  options={options}
                  value={field.value}
                  onValueChange={(id) => field.onChange(id)}
                  placeholder={t('personPlaceholder')}
                  searchPlaceholder={t('searchPeople')}
                  emptyText={t('noPeople')}
                />
              )}
            </FormField>
          )}
          <FormField name="role" label={t('role')} required>
            {(field) => (
              <Input
                {...field}
                maxLength={MEMBER_ROLE_MAX}
                placeholder={t('rolePlaceholder')}
                autoComplete="off"
              />
            )}
          </FormField>
          <div className={member ? 'grid gap-3' : 'grid gap-3 sm:grid-cols-2'}>
            <FormField name="allocation" label={t('allocation')} required>
              {(field) => (
                <NumberInput
                  aria-label={t('allocation')}
                  value={field.value}
                  onValueChange={field.onChange}
                  min={ALLOCATION_MIN}
                  max={ALLOCATION_MAX}
                  step={ALLOCATION_STEP}
                />
              )}
            </FormField>
            {member ? null : (
              <FormField name="joinedOn" label={t('joined')} required>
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
            )}
          </div>

          {week ? (
            over ? (
              <div
                role="status"
                className="border-warning/40 bg-warning-soft rounded-xl border px-4 py-3 text-sm"
              >
                <p className="text-warning font-semibold">
                  {t('overTitle', { total: week.total, name: firstName(name) })}
                </p>
                <p className="text-muted mt-0.5">
                  {week.parts.map((p) => `${p.name} ${p.allocation}%`).join(' + ')}. {t('overBody')}
                </p>
              </div>
            ) : (
              <p className="text-subtle text-sm">
                {t('weekNow', { total: week.total })}
                {week.parts.length > 1
                  ? ` · ${week.parts.map((p) => `${p.code} ${p.allocation}%`).join(' + ')}`
                  : null}
              </p>
            )
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button variant="ghost" type="button" onClick={() => handleOpenChange(false)}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('saving')} successLabel={t('savedShort')}>
              {member ? (over ? t('saveAnyway') : t('save')) : over ? t('addAnyway') : t('add')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
