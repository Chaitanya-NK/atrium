'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { BarList, EmptyState, SegmentedControl, Skeleton } from '@kineticui/ui';
import { ChartIcon } from '@kineticui/icons';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { InsightsViewer } from '../enums/exits.enums';
import { useExitInsights } from '../hooks/use-interviews';
import type { Insights } from '../schemas/interviews.schema';
import { leaveRate, ratingShare, ratingTone } from '../utils/insights.utils';

const HR = 'hr';
const CEO = 'ceo';

const TONE = {
  danger: 'bg-danger',
  warning: 'bg-warning',
  success: 'bg-success',
  muted: 'bg-surface-raised',
} as const;

/** Why people leave. HR can preview what the CEO sees; the CEO sees totals only. */
export function ExitInsightsScreen({ canSeeAnswers }: { canSeeAnswers: boolean }) {
  const t = useTranslations('exits.insights');
  const [view, setView] = useState<string>(canSeeAnswers ? HR : CEO);
  const insights = useExitInsights(view === CEO);
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        {canSeeAnswers ? (
          <SegmentedControl
            aria-label={t('viewAs')}
            defaultValue={HR}
            value={view}
            onValueChange={setView}
            options={[
              { value: HR, label: t('hrView') },
              { value: CEO, label: t('ceoView') },
            ]}
            className="whitespace-nowrap"
          />
        ) : null}
      </header>
      {insights.isPending ? (
        <Skeleton className="h-[640px] rounded-2xl" />
      ) : insights.isError ? (
        <EmptyState icon={<ChartIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : insights.data.left === 0 ? (
        <EmptyState icon={<ChartIcon />} title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <InsightsBody data={insights.data} preview={canSeeAnswers && view === CEO} />
      )}
    </div>
  );
}

function InsightsBody({ data, preview }: { data: Insights; preview: boolean }) {
  const t = useTranslations('exits.insights');
  const tr = useTranslations('exits.reasons');
  const ta = useTranslations('exits.areas');
  const format = useFormatter();
  const hr = data.viewer === InsightsViewer.Hr;
  const pct = (x: number) => format.number(x, { style: 'percent', maximumFractionDigits: 0 });
  const one = (x: number | null) =>
    x === null ? '—' : format.number(x, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const month = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  return (
    <>
      {preview || !hr ? (
        <p className="bg-info-soft text-info rounded-xl px-4 py-2.5 text-sm">
          {preview ? t('ceoPreview') : t('ceoNote')}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={t('stats.left')}
          value={format.number(data.left)}
          hint={t('stats.leftHint', { rate: pct(leaveRate(data.left, data.headcount)) })}
        />
        <Stat
          label={t('stats.regretted')}
          value={format.number(data.regretted)}
          hint={t('stats.regrettedHint')}
          tone="text-warning"
        />
        <Stat
          label={t('stats.answered')}
          value={t('stats.of', { n: data.answered, total: data.left })}
          hint={pct(data.left ? data.answered / data.left : 0)}
        />
        <Stat
          label={t('stats.again')}
          value={t('stats.of', { n: data.workAgain.yes ?? 0, total: data.answered })}
          hint={t('stats.againHint', { maybe: data.workAgain.maybe ?? 0 })}
          tone="text-success"
        />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
          <h2 className="font-medium">{t('reasons')}</h2>
          {data.reasons.length === 0 ? (
            <p className="text-subtle text-sm">{t('noAnswers')}</p>
          ) : (
            <BarList items={data.reasons.map((r) => ({ name: tr(r.reason), value: r.count }))} />
          )}
          {data.left > data.answered ? (
            <p className="text-subtle text-xs">
              {t('unanswered', { count: data.left - data.answered })}
            </p>
          ) : null}
        </section>

        <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="flex-1 font-medium">{t('ratings')}</h2>
            <span className="text-subtle text-xs">{t('ratingsHint')}</span>
          </div>
          <ul className="flex flex-col gap-3">
            {data.ratings.map((r) => (
              <li key={r.area} className="flex items-center gap-3 text-sm">
                <span className="w-40 shrink-0">{ta(r.area)}</span>
                <span className="bg-surface-raised relative h-2.5 flex-1 rounded-full">
                  <span
                    className={`absolute inset-y-0 left-0 rounded-full ${TONE[ratingTone(r.now)]}`}
                    style={{ width: `${ratingShare(r.now) * 100}%` }}
                  />
                  {r.before !== null ? (
                    <span
                      className="bg-foreground absolute -inset-y-1 w-0.5"
                      style={{ left: `${ratingShare(r.before) * 100}%` }}
                      title={t('before', { value: one(r.before) })}
                    />
                  ) : null}
                </span>
                <span className="w-8 text-right font-mono">{one(r.now)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="border-border bg-surface overflow-hidden rounded-2xl border">
          <h2 className="px-5 pt-5 pb-2 font-medium">{t('departments')}</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-subtle border-border border-b text-left font-mono text-[10px] tracking-wider uppercase">
                <th className="px-5 py-2.5 font-medium">{t('dept.name')}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t('dept.left')}</th>
                <th className="px-3 py-2.5 text-right font-medium">{t('dept.rate')}</th>
                <th className="px-3 py-2.5 font-medium">{t('dept.top')}</th>
              </tr>
            </thead>
            <tbody>
              {data.departments.map((d) => {
                const rate = leaveRate(d.left, d.headcount);
                return (
                  <tr key={d.department} className="border-border border-b last:border-b-0">
                    <td className="px-5 py-2.5">
                      {d.department === 'Other' ? t('dept.other') : d.department}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono">{d.left}</td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono ${rate >= 0.3 ? 'text-warning' : ''}`}
                    >
                      {pct(rate)}
                    </td>
                    <td className="text-muted px-3 py-2.5">
                      {d.topReason ? tr(d.topReason) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="text-subtle px-5 py-3 text-xs">{t('dept.note')}</p>
        </section>

        {hr ? (
          <section className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-5">
            <div className="flex items-baseline pb-2">
              <h2 className="flex-1 font-medium">{t('quotes')}</h2>
              <span className="text-subtle text-xs">{t('hrOnly')}</span>
            </div>
            {data.quotes.length === 0 ? (
              <p className="text-subtle text-sm">{t('noQuotes')}</p>
            ) : (
              <ul className="flex max-h-[460px] flex-col overflow-y-auto">
                {data.quotes.map((q) => (
                  <li
                    key={`${q.name}-${q.day}`}
                    className="border-border flex flex-col gap-1 border-t py-3 text-sm leading-relaxed"
                  >
                    {q.change ? <span>&ldquo;{q.change}&rdquo;</span> : null}
                    {q.right ? (
                      <span className="text-muted">
                        {t('gotRight')} &ldquo;{q.right}&rdquo;
                      </span>
                    ) : null}
                    <span className="text-subtle text-xs">
                      {[q.name, q.department, month(q.day), q.reason ? tr(q.reason) : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <div className="flex items-baseline">
              <h2 className="flex-1 font-medium">{t('quarters')}</h2>
              <span className="text-subtle text-xs">{t('noNames')}</span>
            </div>
            <ul className="flex flex-col gap-2.5">
              {data.quarters.map((q) => (
                <li key={q.start} className="flex items-center gap-3 text-sm">
                  <span className="w-24 font-mono text-xs">{month(q.start)}</span>
                  <span className="flex flex-1 flex-wrap gap-1" aria-hidden>
                    {Array.from({ length: q.left }, (_, i) => (
                      <span
                        key={i}
                        className={`size-4 rounded ${i < q.regretted ? 'bg-accent' : 'bg-border-strong'}`}
                      />
                    ))}
                  </span>
                  <span className="text-subtle font-mono text-xs">
                    {t('quarterCount', { left: q.left, regretted: q.regretted })}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-subtle text-xs">{t('quarterKey')}</p>
          </section>
        )}
      </div>
    </>
  );
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: string;
}) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className={`font-display text-2xl font-semibold ${tone ?? ''}`}>{value}</span>
      <span className="text-subtle text-xs">{hint}</span>
    </div>
  );
}
