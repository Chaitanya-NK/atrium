'use client';

import { useTranslations } from 'next-intl';
import { Chip, ChipGroup, Textarea, ToggleGroup, ToggleGroupItem } from '@kineticui/ui';
import { COMMENT_MAX } from '../constants/surveys.constants';
import type { Question } from '../schemas/surveys.schema';
import type { DraftAnswer } from '../utils/surveys.utils';

const ENPS = Array.from({ length: 11 }, (_, i) => i);
const RATING = [1, 2, 3, 4, 5];

interface QuestionInputProps {
  question: Question;
  number: number;
  value: DraftAnswer;
  onChange: (next: DraftAnswer) => void;
}

/** One question and its answer control: a 0–10 or 1–5 row, chips, or a comment box. */
export function QuestionInput({ question: q, number, value, onChange }: QuestionInputProps) {
  const t = useTranslations('surveys.answer');
  const labelId = `q-${q.id}`;
  const scale = q.kind === 'enps' ? ENPS : RATING;

  return (
    <fieldset className="flex flex-col gap-2.5" aria-labelledby={labelId}>
      <legend id={labelId} className="mb-2.5 text-[15px] font-medium">
        {number}. {q.text}
        {q.kind === 'multi' ? (
          <span className="text-subtle ml-2 text-sm font-normal">{t('pickAny')}</span>
        ) : null}
        {q.kind === 'comment' ? (
          <span className="text-subtle ml-2 text-sm font-normal">{t('optional')}</span>
        ) : null}
      </legend>

      {q.kind === 'enps' || q.kind === 'rating' ? (
        <div className={q.kind === 'rating' ? 'max-w-[360px]' : 'max-w-[520px]'}>
          <ToggleGroup
            type="single"
            aria-labelledby={labelId}
            value={value.value === null ? '' : String(value.value)}
            onValueChange={(v) => onChange({ ...value, value: v === '' ? null : Number(v) })}
            className="flex w-full gap-1.5"
          >
            {scale.map((n) => (
              <ToggleGroupItem key={n} value={String(n)} variant="accent" className="h-10 flex-1">
                {n}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <div className="text-subtle mt-1.5 flex justify-between text-xs">
            <span>{q.kind === 'enps' ? t('enpsLow') : q.low}</span>
            <span>{q.kind === 'enps' ? t('enpsHigh') : q.high}</span>
          </div>
        </div>
      ) : null}

      {q.kind === 'single' || q.kind === 'multi' ? (
        <ChipGroup
          aria-label={q.text}
          multiple={q.kind === 'multi'}
          value={
            q.kind === 'multi'
              ? value.choices.map(String)
              : value.value === null
                ? []
                : [String(value.value)]
          }
          onValueChange={(vals) =>
            q.kind === 'multi'
              ? onChange({ ...value, choices: vals.map(Number).sort((a, b) => a - b) })
              : onChange({ ...value, value: vals[0] === undefined ? null : Number(vals[0]) })
          }
          className="flex-wrap"
        >
          {q.options.map((o, i) => (
            <Chip key={o} value={String(i)}>
              {o}
            </Chip>
          ))}
        </ChipGroup>
      ) : null}

      {q.kind === 'comment' ? (
        <Textarea
          aria-labelledby={labelId}
          rows={4}
          maxLength={COMMENT_MAX}
          value={value.comment}
          placeholder={t('commentPlaceholder')}
          onChange={(e) => onChange({ ...value, comment: e.target.value })}
        />
      ) : null}
    </fieldset>
  );
}
