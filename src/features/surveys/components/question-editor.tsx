'use client';

import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { Button, Input, Select } from '@kineticui/ui';
import { FormField } from '@kineticui/ui/form';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon, XIcon } from '@kineticui/icons';
import {
  LABEL_MAX,
  OPTION_MAX,
  OPTIONS_MAX,
  QUESTION_KINDS,
  QUESTION_MAX,
  type QuestionKind,
} from '../constants/surveys.constants';
import type { SurveyFormValues } from '../schemas/surveys.schema';

interface QuestionEditorProps {
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
}

/** One question in the survey form: its kind, words, scale labels or options. */
export function QuestionEditor({ index, count, onMove, onRemove }: QuestionEditorProps) {
  const t = useTranslations('surveys.form');
  const form = useFormContext<SurveyFormValues>();
  const kind = useWatch({ control: form.control, name: `questions.${index}.kind` });
  const options = useFieldArray({
    control: form.control,
    // react-hook-form's field arrays want objects; options are plain strings, so cast the name.
    name: `questions.${index}.options` as never,
  });

  const changeKind = (next: QuestionKind) => {
    form.setValue(`questions.${index}.kind`, next, { shouldDirty: true });
    const opts = form.getValues(`questions.${index}.options`);
    if ((next === 'single' || next === 'multi') && opts.length < 2) {
      form.setValue(
        `questions.${index}.options`,
        [...opts, '', ''].slice(0, Math.max(2, opts.length)),
      );
    }
    if (next === 'rating') {
      if (!form.getValues(`questions.${index}.low`))
        form.setValue(`questions.${index}.low`, t('defaultLow'));
      if (!form.getValues(`questions.${index}.high`))
        form.setValue(`questions.${index}.high`, t('defaultHigh'));
    }
  };

  return (
    <section className="border-border bg-surface flex gap-3 rounded-2xl border p-4">
      <span className="text-subtle w-6 pt-3 text-right font-mono text-xs">{index + 1}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
          <FormField name={`questions.${index}.text`} label={t('question')} required>
            {(field) => <Input {...field} maxLength={QUESTION_MAX} />}
          </FormField>
          <FormField name={`questions.${index}.kind`} label={t('kind')}>
            {(field) => (
              <Select
                id={field.id}
                aria-label={t('kind')}
                value={field.value}
                onValueChange={(v) => changeKind(v as QuestionKind)}
                options={QUESTION_KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
              />
            )}
          </FormField>
        </div>
        {kind === 'rating' ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField name={`questions.${index}.low`} label={t('low')}>
              {(field) => <Input {...field} maxLength={LABEL_MAX} />}
            </FormField>
            <FormField name={`questions.${index}.high`} label={t('high')}>
              {(field) => <Input {...field} maxLength={LABEL_MAX} />}
            </FormField>
          </div>
        ) : null}
        {kind === 'single' || kind === 'multi' ? (
          <FormField name={`questions.${index}.options`} label={t('options')}>
            {() => (
              <div className="flex flex-col gap-2">
                {options.fields.map((o, i) => (
                  <div key={o.id} className="flex items-center gap-2">
                    <Input
                      {...form.register(`questions.${index}.options.${i}`)}
                      aria-label={t('option', { number: i + 1 })}
                      maxLength={OPTION_MAX}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={t('removeOption')}
                      disabled={options.fields.length <= 2}
                      onClick={() => options.remove(i)}
                    >
                      <XIcon size={14} aria-hidden />
                    </Button>
                  </div>
                ))}
                {options.fields.length < OPTIONS_MAX ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="self-start"
                    onClick={() => options.append('' as never)}
                  >
                    <PlusIcon size={14} aria-hidden /> {t('addOption')}
                  </Button>
                ) : null}
              </div>
            )}
          </FormField>
        ) : null}
        <span className="text-subtle text-xs">{t(`hints.${kind}`)}</span>
      </div>
      <div className="flex flex-col gap-1 pt-6">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('moveUp')}
          disabled={index === 0}
          onClick={() => onMove(index - 1)}
        >
          <ArrowUpIcon size={14} aria-hidden />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('moveDown')}
          disabled={index === count - 1}
          onClick={() => onMove(index + 1)}
        >
          <ArrowDownIcon size={14} aria-hidden />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={t('removeQuestion')}
          disabled={count <= 1}
          onClick={onRemove}
        >
          <TrashIcon size={14} aria-hidden />
        </Button>
      </div>
    </section>
  );
}
