'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  Combobox,
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { ROUTES } from '@/shared/constants/routes';
import { TEAM_DESCRIPTION_MAX, TEAM_NAME_MAX } from '../constants/teams.constants';
import { useDeleteTeam, useSaveTeam, useTeamCandidates } from '../hooks/use-teams';
import { teamFormSchema, type TeamDetail, type TeamFormInput } from '../schemas/teams.schema';

/** Rules the database checks that belong to one field: the message goes under that field. */
const FIELD_RULES = {
  name_invalid: 'name',
  name_taken: 'name',
  description_too_long: 'description',
  department_not_found: 'departmentId',
  lead_not_active: 'leadId',
  employee_not_found: 'leadId',
} as const satisfies Record<string, keyof TeamFormInput>;

interface TeamFormDialogProps {
  /** null: a new team. */
  team: TeamDetail | null;
  departments: readonly { id: string; name: string }[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Create a team, or change its name, department, lead and description. Also deletes it. */
export function TeamFormDialog({ team, departments, open, onOpenChange }: TeamFormDialogProps) {
  const t = useTranslations('teams.form');
  const router = useRouter();
  const save = useSaveTeam();
  const remove = useDeleteTeam();
  const candidates = useTeamCandidates(open);
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      teamFormSchema({
        nameRequired: t('errors.nameRequired'),
        nameTooLong: t('errors.nameTooLong', { max: TEAM_NAME_MAX }),
        departmentRequired: t('errors.departmentRequired'),
        descriptionTooLong: t('errors.descriptionTooLong', { max: TEAM_DESCRIPTION_MAX }),
      }),
    [t],
  );
  const defaults: TeamFormInput = {
    teamId: team?.id ?? '',
    name: team?.name ?? '',
    departmentId: team?.departmentId ?? '',
    leadId: team?.leadId ?? '',
    description: team?.description ?? '',
  };
  const form = useForm<TeamFormInput>({ resolver: zodResolver(schema), defaultValues: defaults });

  // Members first, so the usual pick is at the top; anyone else moves in as lead.
  const leadOptions = useMemo(() => {
    const people = candidates.data?.people ?? [];
    const inTeam = (id: string | null) => team !== null && id === team.id;
    return [...people]
      .sort((a, b) => Number(inTeam(b.teamId)) - Number(inTeam(a.teamId)))
      .map((p) => ({
        value: p.id,
        label: inTeam(p.teamId)
          ? `${p.name} · ${p.title}`
          : `${p.name} · ${p.teamName ? t('fromTeam', { team: p.teamName }) : t('noTeam')}`,
      }));
  }, [candidates.data, team, t]);

  function handleOpenChange(next: boolean) {
    if (!next) {
      form.reset(defaults);
      setFailure(null);
    }
    onOpenChange(next);
  }

  async function onSubmit(values: TeamFormInput) {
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
    toast.success(team ? t('saved', { name: values.name }) : t('created', { name: values.name }));
    onOpenChange(false);
    if (!team) router.push(ROUTES.team(result.data.teamId));
  }

  async function handleDelete() {
    if (!team) return;
    const result = await remove.mutateAsync({ teamId: team.id });
    if (!result.ok) {
      toast.error(t('errors.deleteFailed'));
      return;
    }
    toast.success(t('deleted', { name: team.name }));
    onOpenChange(false);
    router.push(ROUTES.teams);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{team ? t('editTitle') : t('newTitle')}</DialogTitle>
          <DialogDescription>{team ? t('editSubtitle') : t('newSubtitle')}</DialogDescription>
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
            {(field) => <Input {...field} maxLength={TEAM_NAME_MAX} autoComplete="off" />}
          </FormField>
          <FormField name="departmentId" label={t('department')} required>
            {(field) => (
              <Select
                aria-label={t('department')}
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
                value={field.value}
                onValueChange={field.onChange}
                placeholder={t('departmentPlaceholder')}
                invalid={field.invalid}
              />
            )}
          </FormField>
          <FormField name="leadId" label={t('lead')} description={t('leadHint')}>
            {(field) => (
              <Combobox
                aria-label={t('lead')}
                options={leadOptions}
                value={field.value}
                onValueChange={(id) => field.onChange(id)}
                placeholder={t('leadPlaceholder')}
                searchPlaceholder={t('searchPeople')}
                emptyText={t('noPeople')}
              />
            )}
          </FormField>
          <FormField name="description" label={t('description')} description={t('optional')}>
            {(field) => <Textarea {...field} rows={2} maxLength={TEAM_DESCRIPTION_MAX} />}
          </FormField>

          <div className="flex flex-wrap items-center gap-3">
            {team ? (
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" type="button" className="text-danger">
                    {t('delete')}
                  </Button>
                }
                title={t('deleteTitle', { name: team.name })}
                description={t('deleteBody', { count: team.members.length })}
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
              {team ? t('save') : t('create')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
