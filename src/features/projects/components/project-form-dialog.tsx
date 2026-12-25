'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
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
  Select,
  Switch,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { ROUTES } from '@/shared/constants/routes';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import {
  ALLOCATION_DEFAULT,
  ALLOCATION_MAX,
  ALLOCATION_MIN,
  ALLOCATION_STEP,
  PROJECT_CLIENT_MAX,
  PROJECT_CODE_MAX,
  PROJECT_DESCRIPTION_MAX,
  PROJECT_NAME_MAX,
} from '../constants/projects.constants';
import { ProjectHealth, ProjectStatus } from '../enums/projects.enums';
import { useProjectCandidates, useSaveProject } from '../hooks/use-projects';
import {
  projectFormSchema,
  type ProjectDetail,
  type ProjectFormInput,
} from '../schemas/projects.schema';

/** Rules the database checks that belong to one field: the message goes under that field. */
const FIELD_RULES = {
  code_invalid: 'code',
  code_taken: 'code',
  name_invalid: 'name',
  name_taken: 'name',
  description_too_long: 'description',
  client_too_long: 'client',
  billable_needs_client: 'client',
  dates_invalid: 'endDate',
  lead_required: 'leadId',
  lead_not_active: 'leadId',
  lead_not_member: 'leadId',
  lead_allocation_invalid: 'leadAllocation',
} as const satisfies Record<string, keyof ProjectFormInput>;

interface ProjectFormDialogProps {
  /** null: a new project. */
  project: ProjectDetail | null;
  today: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Start a project, or change its details, status, health, lead and dates. */
export function ProjectFormDialog({ project, today, open, onOpenChange }: ProjectFormDialogProps) {
  const t = useTranslations('projects.form');
  const tp = useTranslations('projects');
  const locale = useLocale();
  const router = useRouter();
  const save = useSaveProject();
  // A new project can be led by anyone; after that, only by someone on the team.
  const candidates = useProjectCandidates(open && project === null);
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      projectFormSchema({
        codeInvalid: t('errors.codeInvalid'),
        nameRequired: t('errors.nameRequired'),
        nameTooLong: t('errors.nameTooLong', { max: PROJECT_NAME_MAX }),
        descriptionTooLong: t('errors.descriptionTooLong', { max: PROJECT_DESCRIPTION_MAX }),
        clientTooLong: t('errors.clientTooLong', { max: PROJECT_CLIENT_MAX }),
        billableNeedsClient: t('errors.billableNeedsClient'),
        leadRequired: t('errors.leadRequired'),
        allocationInvalid: t('errors.allocationInvalid'),
        startRequired: t('errors.startRequired'),
        endBeforeStart: t('errors.endBeforeStart'),
      }),
    [t],
  );
  const defaults: ProjectFormInput = {
    projectId: project?.id ?? '',
    code: project?.code ?? '',
    name: project?.name ?? '',
    description: project?.description ?? '',
    client: project?.client ?? '',
    billable: project?.billable ?? false,
    status: project?.status ?? ProjectStatus.Planning,
    health: project?.health ?? ProjectHealth.OnTrack,
    leadId: project?.leadId ?? '',
    leadAllocation: ALLOCATION_DEFAULT,
    startDate: project?.startDate ?? today,
    endDate: project?.endDate ?? '',
  };
  const form = useForm<ProjectFormInput>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  const leadOptions = useMemo(
    () =>
      project
        ? project.members.map((m) => ({ value: m.id, label: `${m.name} · ${m.role}` }))
        : (candidates.data?.people ?? []).map((p) => ({
            value: p.id,
            label: `${p.name} · ${p.title}`,
          })),
    [project, candidates.data],
  );

  function handleOpenChange(next: boolean) {
    if (!next) {
      form.reset(defaults);
      setFailure(null);
    }
    onOpenChange(next);
  }

  async function onSubmit(values: ProjectFormInput) {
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
      project ? t('saved', { name: values.name }) : t('created', { name: values.name }),
    );
    onOpenChange(false);
    if (!project) router.push(ROUTES.project(result.data.projectId));
  }

  const statusOptions = Object.values(ProjectStatus).map((s) => ({
    value: s,
    label: tp(`status.${s}`),
  }));
  const healthOptions = Object.values(ProjectHealth).map((h) => ({
    value: h,
    label: tp(`health.${h}`),
  }));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{project ? t('editTitle') : t('newTitle')}</DialogTitle>
          <DialogDescription>{project ? t('editSubtitle') : t('newSubtitle')}</DialogDescription>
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
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
            <FormField name="code" label={t('code')} description={t('codeHint')} required>
              {(field) => (
                <Input
                  {...field}
                  onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                  maxLength={PROJECT_CODE_MAX}
                  autoComplete="off"
                  className="font-mono"
                />
              )}
            </FormField>
            <FormField name="name" label={t('name')} required>
              {(field) => <Input {...field} maxLength={PROJECT_NAME_MAX} autoComplete="off" />}
            </FormField>
          </div>
          <FormField name="description" label={t('description')} description={t('optional')}>
            {(field) => <Textarea {...field} rows={2} maxLength={PROJECT_DESCRIPTION_MAX} />}
          </FormField>
          <div className="grid items-start gap-3 sm:grid-cols-[1fr_auto]">
            <FormField name="client" label={t('client')} description={t('clientHint')}>
              {(field) => <Input {...field} maxLength={PROJECT_CLIENT_MAX} autoComplete="off" />}
            </FormField>
            <FormField name="billable" label={t('billable')} description={t('billableHint')}>
              {(field) => (
                <Switch
                  aria-label={t('billable')}
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  className="mt-2"
                />
              )}
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField name="status" label={t('status')} required>
              {(field) => (
                <Select
                  aria-label={t('status')}
                  options={statusOptions}
                  value={field.value}
                  onValueChange={field.onChange}
                />
              )}
            </FormField>
            <FormField name="health" label={t('health')} required>
              {(field) => (
                <Select
                  aria-label={t('health')}
                  options={healthOptions}
                  value={field.value}
                  onValueChange={field.onChange}
                />
              )}
            </FormField>
          </div>
          <div className={project ? 'grid gap-3' : 'grid gap-3 sm:grid-cols-[1fr_180px]'}>
            <FormField
              name="leadId"
              label={t('lead')}
              description={project ? t('leadHintEdit') : t('leadHintNew')}
              required
            >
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
            {project ? null : (
              <FormField name="leadAllocation" label={t('leadAllocation')} required>
                {(field) => (
                  <NumberInput
                    aria-label={t('leadAllocation')}
                    value={field.value}
                    onValueChange={field.onChange}
                    min={ALLOCATION_MIN}
                    max={ALLOCATION_MAX}
                    step={ALLOCATION_STEP}
                  />
                )}
              </FormField>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField name="startDate" label={t('start')} required>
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
            <FormField name="endDate" label={t('end')} description={t('endHint')}>
              {(field) => (
                <div className="flex items-center gap-2">
                  <DatePicker
                    id={field.id}
                    locale={locale}
                    placeholder={t('datePlaceholder')}
                    value={field.value ? fromDateOnly(field.value) : undefined}
                    onValueChange={(date) => field.onChange(toDateOnly(date))}
                    className="flex-1"
                  />
                  {field.value ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => field.onChange('')}
                    >
                      {t('clearEnd')}
                    </Button>
                  ) : null}
                </div>
              )}
            </FormField>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button variant="ghost" type="button" onClick={() => handleOpenChange(false)}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('saving')} successLabel={t('savedShort')}>
              {project ? t('save') : t('create')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
