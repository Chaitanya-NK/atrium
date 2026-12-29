'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button, Skeleton, Switch, Textarea, toast } from '@kineticui/ui';
import { NOTES_MAX, RATING_AREAS } from '../constants/exits.constants';
import { useInterviewFor, useSaveNotes } from '../hooks/use-interviews';
import type { HrInterview } from '../schemas/interviews.schema';

/** HR: what the leaver said, next to the company's averages, and HR's own notes. */
export function InterviewPanel({
  employeeId,
  firstName,
}: {
  employeeId: string;
  firstName: string;
}) {
  const t = useTranslations('exits.panel');
  const data = useInterviewFor(employeeId);
  return (
    <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <h2 className="font-medium">{t('title')}</h2>
      {data.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : data.isError ? (
        <p className="text-danger text-sm">{t('error')}</p>
      ) : (
        <PanelBody employeeId={employeeId} firstName={firstName} data={data.data} />
      )}
    </section>
  );
}

function PanelBody({
  employeeId,
  firstName,
  data,
}: {
  employeeId: string;
  firstName: string;
  data: HrInterview;
}) {
  const t = useTranslations('exits.panel');
  const tr = useTranslations('exits.reasons');
  const ta = useTranslations('exits.areas');
  const tn = useTranslations('exits.answers');
  const format = useFormatter();
  const save = useSaveNotes();
  const [notes, setNotes] = useState(data.notes ?? '');
  const [regretted, setRegretted] = useState(data.regretted);
  const changed = notes.trim() !== (data.notes ?? '') || regretted !== data.regretted;
  const i = data.interview;

  async function onSave() {
    const result = await save.mutateAsync({ employeeId, notes, regretted });
    if (result.ok) toast.success(t('saved'));
    else toast.error(t(`errors.${result.code}`, { max: NOTES_MAX }));
  }

  return (
    <>
      {i ? (
        <div className="flex flex-col gap-4">
          <p className="text-subtle text-xs">
            {t('answered', {
              name: firstName,
              date: format.dateTime(new Date(i.submittedAt), { day: 'numeric', month: 'short' }),
            })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge variant="neutral">{t('mainReason', { reason: tr(i.mainReason) })}</Badge>
            <Badge variant="neutral">{t('again', { answer: tn(i.workAgain) })}</Badge>
            <Badge variant="neutral">{t('recommend', { answer: tn(i.recommend) })}</Badge>
          </div>
          <ul className="flex flex-col gap-2">
            {RATING_AREAS.map((area) => {
              const v = i.ratings[area];
              const avg = data.averages[area];
              return (
                <li key={area} className="flex items-center gap-3 text-sm">
                  <span className="w-40 shrink-0">{ta(area)}</span>
                  <span className="flex w-36 gap-0.5" aria-hidden>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span
                        key={n}
                        className={`h-2 flex-1 rounded-sm ${n <= v ? 'bg-accent' : 'bg-surface-raised'}`}
                      />
                    ))}
                  </span>
                  <span className="w-4 font-mono">{v}</span>
                  {avg !== null ? (
                    <span className="text-subtle text-xs">
                      {t('company', { avg: format.number(avg, { minimumFractionDigits: 1 }) })}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {i.changeText || i.rightText ? (
            <dl className="flex flex-col gap-2 text-sm leading-relaxed">
              {i.changeText ? (
                <>
                  <dt className="text-subtle text-xs">{t('change')}</dt>
                  <dd>&ldquo;{i.changeText}&rdquo;</dd>
                </>
              ) : null}
              {i.rightText ? (
                <>
                  <dt className="text-subtle text-xs">{t('right')}</dt>
                  <dd>&ldquo;{i.rightText}&rdquo;</dd>
                </>
              ) : null}
            </dl>
          ) : null}
        </div>
      ) : (
        <p className="text-muted text-sm">{t('notYet', { name: firstName })}</p>
      )}

      <div className="border-border flex flex-col gap-3 border-t pt-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`notes-${employeeId}`} className="text-sm font-medium">
            {t('notes')}
          </label>
          <Textarea
            id={`notes-${employeeId}`}
            rows={3}
            maxLength={NOTES_MAX}
            placeholder={t('notesPlaceholder')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        <Switch
          label={t('regretted')}
          description={t('regrettedHint')}
          checked={regretted}
          onCheckedChange={setRegretted}
        />
        <Button
          variant="outline"
          size="sm"
          className="self-end"
          onClick={onSave}
          disabled={!changed || save.isPending}
        >
          {save.isPending ? t('saving') : t('save')}
        </Button>
        {data.notesBy && data.notesAt ? (
          <p className="text-subtle text-right text-xs">
            {t('lastBy', {
              name: data.notesBy,
              date: format.dateTime(new Date(data.notesAt), { day: 'numeric', month: 'short' }),
            })}
          </p>
        ) : null}
      </div>
    </>
  );
}
