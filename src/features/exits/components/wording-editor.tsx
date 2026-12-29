'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Input, Textarea } from '@kineticui/ui';
import { unknownFields } from '@/shared/utils/letters';
import { BODY_MAX, HEADING_MAX, LETTER_FIELDS } from '../constants/exits.constants';

export interface Wording {
  heading: string;
  body: string;
}

/** Heading and letter text, with the {fields} one click away. */
export function WordingEditor({
  value,
  onChange,
  idPrefix,
}: {
  value: Wording;
  onChange: (next: Wording) => void;
  idPrefix: string;
}) {
  const t = useTranslations('exits.wording');
  const tf = useTranslations('exits.fields');
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const unknown = unknownFields(`${value.heading} ${value.body}`, LETTER_FIELDS);

  /** Puts {field} where the cursor is (or at the end). */
  function insert(field: string) {
    const el = bodyRef.current;
    const token = `{${field}}`;
    const start = el?.selectionStart ?? value.body.length;
    const end = el?.selectionEnd ?? value.body.length;
    const body = value.body.slice(0, start) + token + value.body.slice(end);
    onChange({ ...value, body });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-heading`} className="text-sm font-medium">
          {t('heading')}
        </label>
        <Input
          id={`${idPrefix}-heading`}
          maxLength={HEADING_MAX}
          value={value.heading}
          onChange={(e) => onChange({ ...value, heading: e.target.value })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-body`} className="text-sm font-medium">
          {t('body')}
        </label>
        <Textarea
          ref={bodyRef}
          id={`${idPrefix}-body`}
          rows={12}
          maxLength={BODY_MAX}
          value={value.body}
          onChange={(e) => onChange({ ...value, body: e.target.value })}
          className="font-mono text-[12.5px] leading-relaxed"
        />
        <p className="text-subtle text-xs">{t('bodyHint')}</p>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t('insert')}</span>
        <div className="flex flex-wrap gap-1.5">
          {LETTER_FIELDS.map((f) => (
            <button
              key={f}
              type="button"
              title={tf(f)}
              onClick={() => insert(f)}
              className="border-border bg-surface-raised text-accent hover:border-accent/50 rounded-full border px-2.5 py-0.5 font-mono text-xs"
            >
              {`{${f}}`}
            </button>
          ))}
        </div>
      </div>
      {unknown.length > 0 ? (
        <p role="alert" className="text-danger text-sm">
          {t('unknown', { fields: unknown.map((f) => `{${f}}`).join(', ') })}
        </p>
      ) : null}
    </div>
  );
}
