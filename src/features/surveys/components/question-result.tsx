'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { BarList } from '@kineticui/ui';
import { LockIcon } from '@kineticui/icons';
import type { QuestionResult as Result } from '../schemas/surveys.schema';
import { enpsBreakdown, ratingAverage } from '../utils/surveys.utils';

interface QuestionResultProps {
  result: Result;
  /** A rating's average now minus in the round before (null without one), for "up 0.3". */
  change: number | null;
}

/** One question's answers: the eNPS split, how 1–5 answers spread, option totals or comments. */
export function QuestionResult({ result: r, change }: QuestionResultProps) {
  const t = useTranslations('surveys.results');
  const format = useFormatter();
  const pct = (n: number) => (r.responses ? Math.round((100 * n) / r.responses) : 0);

  if (r.kind === 'enps') {
    const e = enpsBreakdown(r.counts);
    const parts = [
      { key: 'promoters', share: e.promoters, className: 'bg-accent text-accent-foreground' },
      { key: 'passives', share: e.passives, className: 'bg-surface-raised text-foreground' },
      { key: 'detractors', share: e.detractors, className: 'bg-danger text-white' },
    ] as const;
    return (
      <Card title={r.text} hint={t('enpsHint')}>
        <div className="flex h-8 overflow-hidden rounded-lg text-xs font-semibold">
          {parts.map((p) =>
            p.share > 0 ? (
              <div
                key={p.key}
                className={`flex items-center px-2.5 whitespace-nowrap ${p.className}`}
                style={{ width: `${p.share}%` }}
              >
                {p.share >= 12 ? t(p.key, { share: p.share }) : ''}
              </div>
            ) : null,
          )}
        </div>
        <ul className="text-subtle flex flex-wrap gap-4 text-xs">
          {parts.map((p) => (
            <li key={p.key}>{t(p.key, { share: p.share })}</li>
          ))}
        </ul>
      </Card>
    );
  }

  if (r.kind === 'rating') {
    const avg = ratingAverage(r.counts);
    const label = (score: number) =>
      score === 1 && r.low
        ? `1 · ${r.low}`
        : score === 5 && r.high
          ? `5 · ${r.high}`
          : String(score);
    return (
      <Card title={r.text}>
        <div className="flex items-baseline gap-2">
          <span className="font-display text-3xl font-semibold tabular-nums">
            {avg === null ? '—' : format.number(avg, { minimumFractionDigits: 1 })}
          </span>
          <span className="text-subtle text-sm">
            {t('averageOf5')}
            {change !== null ? ` · ${changeText(t, change, 1)}` : ''}
          </span>
        </div>
        <BarList
          items={[5, 4, 3, 2, 1].map((score) => ({
            name: label(score),
            value: r.counts[score - 1] ?? 0,
          }))}
          sorted={false}
        />
      </Card>
    );
  }

  if (r.kind === 'single' || r.kind === 'multi') {
    return (
      <Card title={r.text} hint={r.kind === 'multi' ? t('multiHint') : undefined}>
        <BarList
          items={r.options.map((o, i) => ({ name: o, value: r.counts[i] ?? 0 }))}
          format={(n) => `${n} · ${pct(n)}%`}
          sorted
        />
      </Card>
    );
  }

  return (
    <Card
      title={r.text}
      hint={
        <span className="flex items-center gap-1.5">
          <LockIcon size={12} aria-hidden /> {t('commentsHint', { count: r.comments.length })}
        </span>
      }
    >
      {r.comments.length === 0 ? (
        <p className="text-subtle text-sm">{t('noComments')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {r.comments.map((c, i) => (
            <li
              key={i}
              className="border-border bg-background rounded-xl border px-3.5 py-3 text-sm leading-relaxed whitespace-pre-line"
            >
              {c}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** "up 0.3" / "down 6" / "no change", for a difference from the round before. */
export function changeText(
  t: ReturnType<typeof useTranslations<'surveys.results'>>,
  delta: number,
  decimals: number,
): string {
  const size = Math.abs(delta).toFixed(decimals);
  if (Number(size) === 0) return t('steady');
  return delta > 0 ? t('up', { size }) : t('down', { size });
}

function Card({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="font-display flex-1 text-[15px] font-semibold">{title}</h2>
        {hint ? <span className="text-subtle text-xs">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}
