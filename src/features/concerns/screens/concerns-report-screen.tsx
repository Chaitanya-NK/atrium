'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { SegmentedControl, Skeleton, StatCard } from '@kineticui/ui';
import { CONCERN_KINDS, CONCERN_OUTCOMES, type ConcernKind } from '../constants/concerns.constants';
import { useConcernStats } from '../hooks/use-concerns';

const COLORS: Record<ConcernKind, string> = {
  harassment: 'var(--color-chart-1, #f9a8d4)',
  ethics: 'var(--color-chart-2, #fbbf5a)',
  safety: 'var(--color-chart-3, #fca5a5)',
  unfair: 'var(--color-chart-4, #9aa6ff)',
};
/** How wide a "fewer than 3" segment draws: between 1 and 2. */
const FEW = 1.5;

/** Counts only, for HR and the CEO: no names, no details, nothing under 3 shown exactly. */
export function ConcernsReportScreen({ thisYear }: { thisYear: number }) {
  const t = useTranslations('concerns.report');
  const tc = useTranslations('concerns');
  const [year, setYear] = useState(thisYear);
  const query = useConcernStats(year);
  const s = query.data;
  const count = (n: number | null) => (n === null ? t('few') : String(n));
  const max = Math.max(
    4,
    ...(s?.byQuarter ?? []).map((q) =>
      CONCERN_KINDS.reduce((sum, k) => sum + (q.kinds[k] ?? FEW), 0),
    ),
  );

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <SegmentedControl
          aria-label={t('year')}
          defaultValue={String(thisYear)}
          value={String(year)}
          onValueChange={(v) => setYear(Number(v))}
          options={[thisYear - 1, thisYear].map((y) => ({ value: String(y), label: String(y) }))}
        />
      </header>

      {!s ? (
        <Skeleton className="h-[420px] rounded-2xl" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={t('received')}
              value={String(s.received)}
              hint={t('anonymous', { count: s.anonymous })}
            />
            <StatCard
              label={t('ackInTime')}
              value={s.ackInTime === null ? '–' : `${s.ackInTime}%`}
              hint={s.ackDays === null ? undefined : t('ackDays', { days: s.ackDays })}
            />
            <StatCard
              label={t('closeDays')}
              value={s.closeDays === null ? '–' : t('days', { days: s.closeDays })}
              hint={
                s.closeDaysHarassment === null
                  ? undefined
                  : t('closeDaysHarassment', { days: s.closeDaysHarassment })
              }
            />
            <StatCard
              label={t('escalated')}
              value={String(s.escalated)}
              hint={t('escalatedHint')}
            />
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
              <h2 className="font-display text-base font-semibold">{t('byQuarter')}</h2>
              <ul className="text-muted flex flex-wrap gap-4 text-xs">
                {CONCERN_KINDS.map((k) => (
                  <li key={k} className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm" style={{ background: COLORS[k] }} />
                    {tc(`kinds.${k}`)}
                  </li>
                ))}
              </ul>
              <ol className="flex flex-col gap-2.5">
                {s.byQuarter.map((q) => {
                  const total = CONCERN_KINDS.reduce((sum, k) => sum + (q.kinds[k] ?? 0), 0);
                  return (
                    <li key={q.quarter} className="flex items-center gap-3">
                      <span className="text-muted w-8 text-sm">Q{q.quarter}</span>
                      <span className="bg-surface-raised flex h-[18px] flex-1 overflow-hidden rounded-md">
                        {CONCERN_KINDS.map((k) => {
                          const n = q.kinds[k];
                          if (n === 0) return null;
                          return (
                            <span
                              key={k}
                              title={`${tc(`kinds.${k}`)}: ${count(n)}`}
                              style={{
                                width: `${((n ?? FEW) / max) * 100}%`,
                                background: COLORS[k],
                              }}
                            />
                          );
                        })}
                      </span>
                      <span className="w-14 text-right font-mono text-sm">
                        {q.few.length > 0 ? t('atLeast', { count: total }) : total}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <p className="text-subtle text-xs">{t('fewHint')}</p>
            </section>

            <section className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-5">
              <h2 className="font-display mb-1 text-base font-semibold">{t('outcomes')}</h2>
              {[...CONCERN_OUTCOMES, 'open' as const].map((o) => (
                <div
                  key={o}
                  className="border-border flex justify-between border-t py-2 text-sm first:border-t-0"
                >
                  <span>{o === 'open' ? t('stillOpen') : tc(`outcomes.${o}`)}</span>
                  <span className="font-mono">
                    {count(s.outcomes[o] === undefined ? 0 : s.outcomes[o])}
                  </span>
                </div>
              ))}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
