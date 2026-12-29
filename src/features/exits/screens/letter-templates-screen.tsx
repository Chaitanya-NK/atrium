'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  EmptyState,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { ChevronLeftIcon, FileTextIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { fillLetter, letterDate, unknownFields } from '@/shared/utils/letters';
import { LetterPaper } from '../components/letter-paper';
import { WordingEditor, type Wording } from '../components/wording-editor';
import {
  ADDRESS_MAX,
  COMPANY_MAX,
  DEFAULT_TEMPLATES,
  LETTER_FIELDS,
  LETTER_KINDS,
} from '../constants/exits.constants';
import { LetterKind } from '../enums/exits.enums';
import { useLetterTemplates, useSaveSettings, useSaveTemplate } from '../hooks/use-exits';
import { settingsSchema, type SettingsInput, type TemplatesPage } from '../schemas/exits.schema';

const NOBODY = 'nobody';

/** Someone to preview with. Not a real person. */
const SAMPLE = {
  name: 'Asha Menon',
  empCode: 'LUM000',
  title: 'Account Executive',
  department: 'Sales',
  joinDate: '2023-11-06',
  lastDay: '2027-01-04',
  exitReason: 'resigned',
  pronouns: 'she/her',
};

/** HR: the wording every leaver's letters start from, the letterhead, and who usually signs. */
export function LetterTemplatesScreen() {
  const t = useTranslations('exits.templates');
  const page = useLetterTemplates();
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <Link
        href={ROUTES.employees}
        className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
      >
        <ChevronLeftIcon size={15} aria-hidden /> {t('back')}
      </Link>
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>
      {page.isPending ? (
        <Skeleton className="h-[600px] rounded-2xl" />
      ) : page.isError ? (
        <EmptyState icon={<FileTextIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : (
        <TemplatesBody data={page.data} />
      )}
    </div>
  );
}

function TemplatesBody({ data }: { data: TemplatesPage }) {
  const t = useTranslations('exits.templates');
  const tk = useTranslations('exits.kinds');
  const save = useSaveTemplate();
  const [kind, setKind] = useState<LetterKind>(LetterKind.Relieving);
  const [drafts, setDrafts] = useState<Record<LetterKind, Wording>>(
    () =>
      Object.fromEntries(
        LETTER_KINDS.map((k) => {
          const saved = data.templates.find((x) => x.kind === k);
          return [k, saved ? { heading: saved.heading, body: saved.body } : DEFAULT_TEMPLATES[k]];
        }),
      ) as Record<LetterKind, Wording>,
  );
  const draft = drafts[kind];
  const saved = data.templates.find((x) => x.kind === kind);
  const dirty = !saved || saved.heading !== draft.heading || saved.body !== draft.body;
  const bad =
    !draft.heading.trim() ||
    !draft.body.trim() ||
    unknownFields(`${draft.heading} ${draft.body}`, LETTER_FIELDS).length > 0;
  const signatory = data.signatories.find((s) => s.id === data.signatoryId) ?? null;

  async function onSave() {
    const result = await save.mutateAsync({ kind, ...draft });
    if (result.ok) toast.success(t('saved', { kind: tk(kind) }));
    else toast.error(t(`errors.${result.code}`));
  }

  return (
    <>
      <SegmentedControl
        aria-label={t('which')}
        defaultValue={LetterKind.Relieving}
        value={kind}
        onValueChange={(v) => setKind(v as LetterKind)}
        options={LETTER_KINDS.map((k) => ({ value: k, label: tk(k) }))}
        className="self-start whitespace-nowrap"
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_560px]">
        <div className="flex flex-col gap-5">
          <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
            <WordingEditor
              key={kind}
              value={draft}
              onChange={(next) => setDrafts((d) => ({ ...d, [kind]: next }))}
              idPrefix={`template-${kind}`}
            />
            <div className="flex flex-wrap justify-end gap-3">
              <Button
                variant="ghost"
                onClick={() => setDrafts((d) => ({ ...d, [kind]: DEFAULT_TEMPLATES[kind] }))}
              >
                {t('reset')}
              </Button>
              <Button onClick={onSave} disabled={!dirty || bad || save.isPending}>
                {save.isPending ? t('saving') : t('save')}
              </Button>
            </div>
            <p className="text-subtle text-right text-xs">{t('approvedKeep')}</p>
          </section>
          <SettingsCard data={data} />
        </div>
        <section className="border-border bg-surface overflow-hidden rounded-2xl border lg:sticky lg:top-4">
          <div className="border-border flex items-center border-b px-4 py-2.5">
            <span className="text-subtle flex-1 text-xs">
              {t('preview', { name: SAMPLE.name })}
            </span>
            <span className="text-subtle font-mono text-xs">A4</span>
          </div>
          <div className="bg-surface-raised p-5">
            <LetterPaper
              letter={fillLetter(draft.heading, draft.body, SAMPLE)}
              letterhead={data.letterhead}
              date={letterDate(SAMPLE.lastDay)}
              reference={`${SAMPLE.empCode}/${kind === LetterKind.Relieving ? 'REL' : 'EXP'}`}
              signatory={signatory}
              toWhom={t('toWhom')}
            />
          </div>
        </section>
      </div>
    </>
  );
}

function SettingsCard({ data }: { data: TemplatesPage }) {
  const t = useTranslations('exits.settings');
  const save = useSaveSettings();
  const schema = useMemo(
    () =>
      settingsSchema({
        companyInvalid: t('errors.company_invalid', { max: COMPANY_MAX }),
        addressInvalid: t('errors.address_invalid', { max: ADDRESS_MAX }),
      }),
    [t],
  );
  const form = useForm<SettingsInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      companyName: data.letterhead.companyName,
      address: data.letterhead.address,
      signatoryId: data.signatoryId ?? '',
    },
  });

  async function onSubmit(values: SettingsInput) {
    const result = await save.mutateAsync(values);
    if (result.ok) {
      toast.success(t('saved'));
      form.reset(values);
    } else toast.error(t(`errors.${result.code}`, { max: COMPANY_MAX }));
  }

  return (
    <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <div>
        <h2 className="font-medium">{t('title')}</h2>
        <p className="text-subtle text-sm">{t('subtitle')}</p>
      </div>
      <Form form={form} onSubmit={onSubmit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="companyName" label={t('company')} required>
            {(field) => <Input {...field} maxLength={COMPANY_MAX} />}
          </FormField>
          <FormField name="signatoryId" label={t('signatory')}>
            {(field) => (
              <Select
                aria-label={t('signatory')}
                value={field.value || NOBODY}
                onValueChange={(v) => field.onChange(v === NOBODY ? '' : v)}
                options={[
                  { value: NOBODY, label: t('nobody') },
                  ...data.signatories.map((s) => ({ value: s.id, label: `${s.name}, ${s.title}` })),
                ]}
              />
            )}
          </FormField>
        </div>
        <FormField name="address" label={t('address')} required>
          {(field) => <Input {...field} maxLength={ADDRESS_MAX} />}
        </FormField>
        <div className="flex justify-end">
          <FormSubmit pendingLabel={t('saving')} successLabel={t('done')}>
            {t('save')}
          </FormSubmit>
        </div>
      </Form>
    </section>
  );
}
