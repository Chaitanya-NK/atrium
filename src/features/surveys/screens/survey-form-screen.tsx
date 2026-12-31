'use client';

import { useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  Chip,
  ChipGroup,
  DatePicker,
  EmptyState,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField } from '@kineticui/ui/form';
import { ClipboardListIcon, PlusIcon, RepeatIcon } from '@kineticui/icons';
import { AudiencePicker, type AudienceGroup } from '@/features/announcements';
import { ROUTES } from '@/shared/constants/routes';
import {
  DATE_ONLY_TIME_ZONE,
  fromDateOnly,
  parseDateOnly,
  toDateOnly,
} from '@/shared/utils/date.utils';
import { AnonymousNote } from '../components/anonymous-note';
import { QuestionEditor } from '../components/question-editor';
import {
  ABOUT_MAX,
  LABEL_MAX,
  MIN_PEOPLE,
  ONCE_MAX_DAYS,
  OPEN_DAYS_MAX,
  OPTION_MAX,
  QUESTION_MAX,
  QUESTIONS_MAX,
  REPEAT_WEEKS,
  TITLE_MAX,
} from '../constants/surveys.constants';
import { useSaveSurvey, useSurvey, useTemplates } from '../hooks/use-surveys';
import {
  createSurveyFormSchema,
  type SurveyDetail,
  type SurveyFormValues,
  type SurveyTemplate,
} from '../schemas/surveys.schema';
import { roundDates, toFormQuestion, type FormQuestion } from '../utils/surveys.utils';

const ONCE = 'once';
const REPEATS = 'repeats';

export function SurveyFormScreen({ id }: { id: string | null }) {
  const t = useTranslations('surveys.form');
  const survey = useSurvey(id);
  const templates = useTemplates(true);
  if ((id && survey.isPending) || templates.isPending) {
    return <Skeleton className="m-7 h-[640px] rounded-2xl" />;
  }
  const existing = survey.data?.survey ?? null;
  if (id && (!existing || !existing.editable)) {
    return (
      <div className="p-8">
        <EmptyState icon={<ClipboardListIcon />} title={t('notEditable')} />
      </div>
    );
  }
  return (
    <SurveyForm key={id ?? 'new'} existing={existing} templates={templates.data?.templates ?? []} />
  );
}

function SurveyForm({
  existing,
  templates,
}: {
  existing: SurveyDetail | null;
  templates: readonly SurveyTemplate[];
}) {
  const t = useTranslations('surveys.form');
  const ts = useTranslations('surveys');
  const format = useFormatter();
  const router = useRouter();
  const save = useSaveSurvey();
  const schedule = useRef(false);
  const labels = useMemo(() => ({ low: t('defaultLow'), high: t('defaultHigh') }), [t]);
  const fromTemplate = (tpl: SurveyTemplate | undefined): FormQuestion[] =>
    (tpl?.questions ?? [{ kind: 'rating', text: '' }]).map((q) => toFormQuestion(q, labels));
  const today = new Date(new Date().toDateString());

  const schema = useMemo(
    () =>
      createSurveyFormSchema({
        titleRequired: t('errors.titleRequired'),
        titleTooLong: t('errors.titleTooLong', { max: TITLE_MAX }),
        aboutTooLong: t('errors.aboutTooLong', { max: ABOUT_MAX }),
        datesRequired: t('errors.datesRequired'),
        closesBeforeOpens: t('errors.closesBeforeOpens'),
        tooLongOpen: t('errors.tooLongOpen', { max: ONCE_MAX_DAYS }),
        openDaysInvalid: t('errors.openDaysInvalid'),
        questionsRequired: t('errors.questionsRequired'),
        questionRequired: t('errors.questionRequired'),
        questionTooLong: t('errors.questionTooLong', { max: QUESTION_MAX }),
        labelTooLong: t('errors.labelTooLong', { max: LABEL_MAX }),
        optionsInvalid: t('errors.optionsInvalid', { max: OPTION_MAX }),
        audienceRequired: t('errors.audienceRequired'),
      }),
    [t],
  );
  const form = useForm<SurveyFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      id: existing?.id ?? null,
      title: existing?.title ?? '',
      about: existing?.about ?? '',
      repeats: (existing?.repeatWeeks ?? null) !== null,
      opensOn: existing?.opensOn ?? '',
      closesOn: existing?.closesOn ?? null,
      repeatWeeks: String(existing?.repeatWeeks ?? 2) as SurveyFormValues['repeatWeeks'],
      openDays: String(existing?.openDays ?? 5),
      remind: existing?.remind ?? true,
      audienceAll: existing?.audienceAll ?? true,
      audience: existing?.audience.map((a) => ({ kind: a.kind, id: a.id })) ?? [],
      questions: existing
        ? existing.questions.map((q) => toFormQuestion(q, labels))
        : fromTemplate(templates[0]),
    },
  });
  const questions = useFieldArray({ control: form.control, name: 'questions' });
  const v = useWatch({ control: form.control });
  const weeks = Number(v.repeatWeeks ?? 2);
  const dayCount = Math.min(OPEN_DAYS_MAX, weeks * 7 - 1);
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const preview =
    v.repeats && v.opensOn && Number(v.openDays) >= 1
      ? roundDates(v.opensOn, weeks, Math.min(Number(v.openDays), dayCount), 3)
          .map((r) => `${day(r.opensOn)} – ${day(r.closesOn)}`)
          .join(', ')
      : null;

  const submit = async (values: SurveyFormValues) => {
    const result = await save.mutateAsync({ values, schedule: schedule.current });
    if (!result.ok) {
      const key = `errors.${result.code}` as Parameters<typeof ts>[0];
      toast.error(ts.has(key) ? ts(key) : ts('errors.failed'));
      return;
    }
    toast.success(schedule.current ? t('scheduled') : t('draftSaved'));
    router.push(ROUTES.surveysManage);
    router.refresh();
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {existing ? t('editTitle') : t('newTitle')}
        </h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>
      <Form form={form} onSubmit={submit}>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex flex-col gap-4">
            <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
              <FormField name="title" label={t('title')} required>
                {(field) => <Input {...field} maxLength={TITLE_MAX} />}
              </FormField>
              <FormField name="about" label={t('about')} description={t('aboutHint')}>
                {(field) => <Textarea {...field} rows={2} maxLength={ABOUT_MAX} />}
              </FormField>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-subtle text-sm">{t('fromTemplate')}</span>
                <ChipGroup
                  aria-label={t('fromTemplate')}
                  value={[]}
                  onValueChange={([key]) => {
                    const tpl = templates.find((x) => x.key === key);
                    if (!tpl) return;
                    questions.replace(fromTemplate(tpl));
                    toast.success(t('templateUsed', { name: tpl.name }));
                  }}
                  className="flex-wrap"
                >
                  {templates.map((tpl) => (
                    <Chip key={tpl.key} value={tpl.key} size="sm">
                      {tpl.name}
                    </Chip>
                  ))}
                </ChipGroup>
              </div>
            </section>
            {questions.fields.map((q, i) => (
              <QuestionEditor
                key={q.id}
                index={i}
                count={questions.fields.length}
                onMove={(to) => questions.move(i, to)}
                onRemove={() => questions.remove(i)}
              />
            ))}
            {questions.fields.length < QUESTIONS_MAX ? (
              <Button
                type="button"
                variant="outline"
                className="self-start"
                onClick={() =>
                  questions.append(toFormQuestion({ kind: 'rating', text: '' }, labels))
                }
              >
                <PlusIcon size={15} aria-hidden /> {t('addQuestion')}
              </Button>
            ) : null}
          </div>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-5">
            <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
              <h2 className="font-display text-[15px] font-semibold">{t('when')}</h2>
              <SegmentedControl
                aria-label={t('when')}
                defaultValue={ONCE}
                value={v.repeats ? REPEATS : ONCE}
                onValueChange={(next) =>
                  form.setValue('repeats', next === REPEATS, { shouldDirty: true })
                }
                options={[
                  { value: ONCE, label: t('once') },
                  { value: REPEATS, label: t('repeats') },
                ]}
                className="whitespace-nowrap"
              />
              <FormField name="opensOn" label={v.repeats ? t('firstOpens') : t('opens')} required>
                {(field) => (
                  <DatePicker
                    id={field.id}
                    value={field.value ? fromDateOnly(field.value) : undefined}
                    onValueChange={(d) => field.onChange(toDateOnly(d))}
                    placeholder={t('pickDay')}
                    disabled={(d) => d < today}
                  />
                )}
              </FormField>
              {v.repeats ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField name="repeatWeeks" label={t('every')}>
                      {(field) => (
                        <Select
                          id={field.id}
                          aria-label={t('every')}
                          value={field.value}
                          onValueChange={field.onChange}
                          options={REPEAT_WEEKS.map((w) => ({
                            value: String(w),
                            label: t('weeks', { count: w }),
                          }))}
                        />
                      )}
                    </FormField>
                    <FormField name="openDays" label={t('openFor')}>
                      {(field) => (
                        <Select
                          id={field.id}
                          aria-label={t('openFor')}
                          value={field.value}
                          onValueChange={field.onChange}
                          options={Array.from({ length: dayCount }, (_, i) => ({
                            value: String(i + 1),
                            label: t('days', { count: i + 1 }),
                          }))}
                        />
                      )}
                    </FormField>
                  </div>
                  {preview ? (
                    <span className="text-subtle flex items-start gap-1.5 text-xs">
                      <RepeatIcon size={13} className="mt-0.5 shrink-0" aria-hidden />
                      {t('roundsPreview', { rounds: preview })}
                    </span>
                  ) : null}
                </>
              ) : (
                <FormField name="closesOn" label={t('closes')} required>
                  {(field) => (
                    <DatePicker
                      id={field.id}
                      value={field.value ? fromDateOnly(field.value) : undefined}
                      onValueChange={(d) => field.onChange(toDateOnly(d))}
                      placeholder={t('pickDay')}
                      disabled={(d) => d < today}
                    />
                  )}
                </FormField>
              )}
              <FormField name="remind">
                {(field) => (
                  <Switch
                    id={field.id}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    label={t('remind')}
                    description={t('remindHint')}
                  />
                )}
              </FormField>
            </section>
            <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
              <h2 className="font-display text-[15px] font-semibold">{t('who')}</h2>
              <FormField name="audience">
                {(field) => (
                  <AudiencePicker
                    all={v.audienceAll ?? true}
                    onAllChange={(next) =>
                      form.setValue('audienceAll', next, { shouldDirty: true })
                    }
                    value={(field.value ?? []) as AudienceGroup[]}
                    onChange={field.onChange}
                    minPeople={MIN_PEOPLE}
                  />
                )}
              </FormField>
              <span className="text-subtle text-xs">{t('smallGroups', { min: MIN_PEOPLE })}</span>
            </section>
            <AnonymousNote>{t('anonymous')}</AnonymousNote>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => router.back()}>
                {t('cancel')}
              </Button>
              <Button
                type="submit"
                variant="outline"
                disabled={save.isPending}
                onClick={() => {
                  schedule.current = false;
                }}
              >
                {t('saveDraft')}
              </Button>
              <Button
                type="submit"
                disabled={save.isPending}
                onClick={() => {
                  schedule.current = true;
                }}
              >
                {t('schedule')}
              </Button>
            </div>
          </aside>
        </div>
      </Form>
    </div>
  );
}
