'use client';

import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Badge, Button, Chip, ChipGroup, Textarea, toast } from '@kineticui/ui';
import { CheckCircleIcon } from '@kineticui/icons';
import {
  EXIT_ANSWERS,
  EXIT_REASONS,
  INTERVIEW_TEXT_MAX,
  RATING_AREAS,
} from '../constants/exits.constants';
import { useSaveInterview } from '../hooks/use-interviews';
import {
  interviewFormSchema,
  type Interview,
  type InterviewFormInput,
  type InterviewFormValues,
} from '../schemas/interviews.schema';

const SCALE = ['1', '2', '3', '4', '5'];

/** The leaver's exit interview: send it, and change it until the last day. */
export function InterviewForm({ interview }: { interview: Interview | null }) {
  const t = useTranslations('exits.interview');
  const [editing, setEditing] = useState(interview === null);
  const sent = interview !== null && !editing;
  return (
    <section
      className={`bg-surface flex flex-col gap-4 rounded-2xl border p-5 ${
        sent ? 'border-success/40' : 'border-accent/50'
      }`}
    >
      <div className="flex items-center gap-3">
        <h2 className="flex-1 font-medium">{t('title')}</h2>
        <Badge variant={interview ? 'success' : 'solid'} size="sm">
          {interview ? t('sent') : t('todo')}
        </Badge>
      </div>
      {sent ? (
        <div className="flex flex-col gap-2">
          <p className="text-success flex items-center gap-2 text-sm">
            <CheckCircleIcon size={16} aria-hidden /> {t('thanks')}
          </p>
          <p className="text-muted text-sm">{t('canChange')}</p>
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => setEditing(true)}
          >
            {t('change')}
          </Button>
        </div>
      ) : (
        <>
          <p className="text-muted text-sm leading-relaxed">{t('intro')}</p>
          <InterviewFields interview={interview} onSent={() => setEditing(false)} />
        </>
      )}
    </section>
  );
}

function InterviewFields({
  interview,
  onSent,
}: {
  interview: Interview | null;
  onSent: () => void;
}) {
  const t = useTranslations('exits.interview');
  const tr = useTranslations('exits.reasons');
  const ta = useTranslations('exits.areas');
  const tn = useTranslations('exits.answers');
  const save = useSaveInterview();
  const [failure, setFailure] = useState<string | null>(null);
  const schema = useMemo(
    () =>
      interviewFormSchema({
        required: t('required'),
        textTooLong: t('tooLong', { max: INTERVIEW_TEXT_MAX }),
      }),
    [t],
  );
  const form = useForm<InterviewFormInput, unknown, InterviewFormValues>({
    resolver: zodResolver(schema),
    defaultValues: interview
      ? {
          mainReason: interview.mainReason,
          ratings: interview.ratings,
          workAgain: interview.workAgain,
          recommend: interview.recommend,
          changeText: interview.changeText ?? '',
          rightText: interview.rightText ?? '',
        }
      : { changeText: '', rightText: '' },
  });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit(async (values) => {
    setFailure(null);
    const result = await save.mutateAsync(values);
    if (!result.ok) {
      setFailure(t(`errors.${result.code}`));
      return;
    }
    toast.success(t('sentToast'));
    onSent();
  });

  const missing = (name: string) =>
    name ? (
      <p role="alert" className="text-danger text-xs">
        {name}
      </p>
    ) : null;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t('reason')}</legend>
        <Controller
          control={form.control}
          name="mainReason"
          render={({ field }) => (
            <ChipGroup
              aria-label={t('reason')}
              value={field.value ? [field.value] : []}
              onValueChange={([v]) => v && field.onChange(v)}
              allowDeselect={false}
              className="flex flex-wrap gap-1.5"
            >
              {EXIT_REASONS.map((r) => (
                <Chip key={r} value={r} size="sm">
                  {tr(r)}
                </Chip>
              ))}
            </ChipGroup>
          )}
        />
        {missing(errors.mainReason?.message ?? '')}
      </fieldset>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2 text-sm font-medium">{t('howWasIt')}</legend>
        {RATING_AREAS.map((area) => (
          <Controller
            key={area}
            control={form.control}
            name={`ratings.${area}`}
            render={({ field, fieldState }) => (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="min-w-40 flex-1">{ta(area)}</span>
                <ChipGroup
                  aria-label={ta(area)}
                  value={field.value ? [String(field.value)] : []}
                  onValueChange={([v]) => v && field.onChange(Number(v))}
                  allowDeselect={false}
                  className="flex gap-1"
                >
                  {SCALE.map((n) => (
                    <Chip key={n} value={n} size="sm" className="w-9 justify-center">
                      {n}
                    </Chip>
                  ))}
                </ChipGroup>
                {fieldState.error ? (
                  <span className="text-danger text-xs">{t('pickOne')}</span>
                ) : null}
              </div>
            )}
          />
        ))}
        <p className="text-subtle text-xs">{t('scale')}</p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {(['workAgain', 'recommend'] as const).map((name) => (
          <fieldset key={name} className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">{t(name)}</legend>
            <Controller
              control={form.control}
              name={name}
              render={({ field }) => (
                <ChipGroup
                  aria-label={t(name)}
                  value={field.value ? [field.value] : []}
                  onValueChange={([v]) => v && field.onChange(v)}
                  allowDeselect={false}
                  className="flex gap-1.5"
                >
                  {EXIT_ANSWERS.map((a) => (
                    <Chip key={a} value={a} size="sm">
                      {tn(a)}
                    </Chip>
                  ))}
                </ChipGroup>
              )}
            />
            {missing(errors[name]?.message ?? '')}
          </fieldset>
        ))}
      </div>

      {(['changeText', 'rightText'] as const).map((name) => (
        <div key={name} className="flex flex-col gap-1.5">
          <label htmlFor={`interview-${name}`} className="text-sm font-medium">
            {t(name)}
          </label>
          <Textarea
            id={`interview-${name}`}
            rows={3}
            maxLength={INTERVIEW_TEXT_MAX}
            placeholder={t('optional')}
            invalid={!!errors[name]}
            {...form.register(name)}
          />
          {missing(errors[name]?.message ?? '')}
        </div>
      ))}

      {failure ? (
        <p role="alert" className="text-danger text-sm">
          {failure}
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? t('sending') : t('send')}
        </Button>
      </div>
    </form>
  );
}
