'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { useDayLabels } from '../hooks/use-day-labels';

interface PlanCardProps {
  title: string;
  days: readonly { day: number; date: string; title: string | null; details: string | null }[];
  today: string;
  /** Shown when no day is planned yet. */
  empty: string;
  action?: ReactNode;
}

/** The first week, day by day, as the joiner (or HR) reads it. */
export function PlanCard({ title, days, today, empty, action }: PlanCardProps) {
  const t = useTranslations('onboarding.plan');
  const labels = useDayLabels(today);
  const planned = days.filter((d) => d.title);
  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">{title}</h2>
        {action}
      </div>
      {planned.length === 0 ? (
        <p className="text-subtle text-sm">{empty}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {planned.map((d) => (
            <li key={`plan-${d.day}`} className="flex gap-3">
              <span
                className={`flex w-16 shrink-0 flex-col text-xs ${d.date === today ? 'text-accent' : 'text-subtle'}`}
              >
                <span className="font-mono tracking-wider uppercase">
                  {t('day', { day: d.day })}
                </span>
                <span>{labels.date(d.date)}</span>
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium">{d.title}</span>
                {d.details ? (
                  <span className="text-muted text-xs whitespace-pre-line">{d.details}</span>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
