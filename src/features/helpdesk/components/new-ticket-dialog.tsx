'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  RadioCard,
  RadioGroup,
  Select,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { useMyAssets } from '@/features/assets';
import { KnowledgeSuggestions } from '@/features/knowledge';
import { ROUTES } from '@/shared/constants/routes';
import { BODY_MAX, PRIORITY_ORDER, SUBJECT_MAX, TEAM_ORDER } from '../constants/helpdesk.constants';
import { TicketPriority, TicketTeam } from '../enums/helpdesk.enums';
import { useAttachments } from '../hooks/use-attachments';
import { useCreateTicket } from '../hooks/use-helpdesk';
import {
  newTicketSchema,
  type NewTicketInput,
  type TicketCategory,
} from '../schemas/helpdesk.schema';
import { AttachmentPicker } from './attachment-picker';
import { TEAM_ICON } from './ticket-badges';

/** The asset select can't hold an empty value. */
const NO_ASSET = 'none';

const FIELD_RULES = {
  category_invalid: 'categoryId',
  subject_invalid: 'subject',
  body_invalid: 'body',
  asset_not_yours: 'assetId',
} as const satisfies Record<string, keyof NewTicketInput>;

interface NewTicketDialogProps {
  open: boolean;
  /** Which team the dialog starts on: the card that opened it. */
  team: TicketTeam;
  categories: readonly TicketCategory[];
  onOpenChange: (open: boolean) => void;
}

/** Raise a ticket with a team: what it's about, how urgent, and any files. */
export function NewTicketDialog({ open, team, categories, onOpenChange }: NewTicketDialogProps) {
  const t = useTranslations('helpdesk.new');
  const tt = useTranslations('helpdesk.team');
  const tc = useTranslations('helpdesk.category');
  const tp = useTranslations('helpdesk.priority');
  const router = useRouter();
  const create = useCreateTicket();
  const picker = useAttachments();
  const assets = useMyAssets();
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      newTicketSchema({
        categoryRequired: t('errors.categoryRequired'),
        subjectRequired: t('errors.subjectRequired'),
        subjectTooLong: t('errors.tooLong', { max: SUBJECT_MAX }),
        bodyRequired: t('errors.bodyRequired'),
        bodyTooLong: t('errors.tooLong', { max: BODY_MAX }),
      }),
    [t],
  );
  const firstOf = (tm: TicketTeam) => categories.find((c) => c.team === tm)?.id ?? '';
  const form = useForm<NewTicketInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      team,
      categoryId: firstOf(team),
      priority: TicketPriority.Normal,
      subject: '',
      body: '',
      assetId: '',
      files: [],
    },
  });
  const chosen = useWatch({ control: form.control, name: 'team' });
  const subject = useWatch({ control: form.control, name: 'subject' });
  const body = useWatch({ control: form.control, name: 'body' });
  const options = categories
    .filter((c) => c.team === chosen)
    .map((c) => ({ value: c.id, label: tc(`${c.team}.${c.key}` as Parameters<typeof tc>[0]) }));
  const myAssets = assets.data?.assets ?? [];

  function chooseTeam(next: TicketTeam) {
    form.setValue('team', next);
    form.setValue('categoryId', firstOf(next));
    if (next !== TicketTeam.It) form.setValue('assetId', '');
  }

  async function onSubmit(values: NewTicketInput) {
    setFailure(null);
    const result = await create.mutateAsync({ ...values, files: picker.ready });
    if (!result.ok) {
      const message = t(`errors.${result.code}`);
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    toast.success(t('sent', { ref: result.data.ref, team: tt(values.team) }));
    picker.reset();
    onOpenChange(false);
    router.push(ROUTES.ticket(result.data.ticketId));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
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
          <FormField name="team" label={t('team')} required>
            {(field) => (
              <RadioGroup
                aria-label={t('team')}
                value={field.value}
                onValueChange={(v) => chooseTeam(v as TicketTeam)}
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {TEAM_ORDER.map((tm) => {
                  const Icon = TEAM_ICON[tm];
                  return (
                    <RadioCard
                      key={tm}
                      value={tm}
                      title={tt(tm)}
                      aside={<Icon size={15} aria-hidden />}
                    />
                  );
                })}
              </RadioGroup>
            )}
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField name="categoryId" label={t('category')} required>
              {(field) => (
                <Select
                  id={field.id}
                  aria-label={t('category')}
                  value={field.value}
                  onValueChange={field.onChange}
                  options={options}
                />
              )}
            </FormField>
            <FormField name="priority" label={t('priority')} description={t('priorityHint')}>
              {(field) => (
                <Select
                  id={field.id}
                  aria-label={t('priority')}
                  value={field.value}
                  onValueChange={field.onChange}
                  options={PRIORITY_ORDER.map((p) => ({ value: p, label: tp(p) }))}
                />
              )}
            </FormField>
          </div>
          <FormField name="subject" label={t('subject')} required>
            {(field) => (
              <Input
                {...field}
                maxLength={SUBJECT_MAX}
                placeholder={t(`subjectPlaceholder.${chosen}`)}
                autoComplete="off"
              />
            )}
          </FormField>
          <FormField name="body" label={t('body')} required>
            {(field) => (
              <Textarea
                {...field}
                rows={4}
                maxLength={BODY_MAX}
                placeholder={t('bodyPlaceholder')}
              />
            )}
          </FormField>
          <KnowledgeSuggestions team={chosen} text={`${subject} ${body}`} />
          {chosen === TicketTeam.It && myAssets.length > 0 ? (
            <FormField name="assetId" label={t('asset')} description={t('assetHint')}>
              {(field) => (
                <Select
                  id={field.id}
                  aria-label={t('asset')}
                  value={field.value || NO_ASSET}
                  onValueChange={(v) => field.onChange(v === NO_ASSET ? '' : v)}
                  options={[
                    { value: NO_ASSET, label: t('noAsset') },
                    ...myAssets.map((a) => ({ value: a.id, label: `${a.tag} · ${a.name}` })),
                  ]}
                />
              )}
            </FormField>
          ) : null}
          <AttachmentPicker picker={picker} />
          <p className="text-subtle text-xs">
            {chosen === TicketTeam.Hr ? t('privacyHr') : t('privacy', { team: tt(chosen) })}
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" type="button" onClick={() => onOpenChange(false)}>
              {t('cancel')}
            </Button>
            <FormSubmit
              pendingLabel={t('sending')}
              successLabel={t('sentShort')}
              disabled={picker.busy}
            >
              {t('send', { team: tt(chosen) })}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
