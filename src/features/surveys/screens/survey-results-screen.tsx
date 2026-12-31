'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  EmptyState,
  LineChart,
  SegmentedControl,
  Select,
  Skeleton,
  StatCard,
  toast,
} from '@kineticui/ui';
import { ArrowLeftIcon, ClipboardListIcon, DownloadIcon, EyeOffIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { toCsv } from '@/shared/utils/csv.utils';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { changeText, QuestionResult } from '../components/question-result';
import { MIN_PEOPLE } from '../constants/surveys.constants';
import { useExportAnswers, useResults, useRounds, useSurvey } from '../hooks/use-surveys';
import type { SurveyRound } from '../schemas/surveys.schema';
import { answerRate, exportTable } from '../utils/surveys.utils';

/** How many rounds fit as buttons; more go in a list. */
const ROUND_BUTTONS = 6;

export function SurveyResultsScreen({ id }: { id: string }) {
  const t = useTranslations('surveys.results');
  const format = useFormatter();
  const survey = useSurvey(id);
  const rounds = useRounds(id);
  const list = rounds.data?.rounds ?? [];
  // The latest round with results to show; else the latest one.
  const fallback = [...list].reverse().find((r) => r.shown) ?? list.at(-1) ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const round = list.find((r) => r.roundId === picked) ?? fallback;
  const results = useResults(round?.shown ? round.roundId : null);
  const exporter = useExportAnswers();
  const s = survey.data?.survey ?? null;

  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const roundLabel = (r: SurveyRound) =>
    r.open ? t('roundOpen', { day: day(r.opensOn) }) : day(r.opensOn);

  if (survey.isPending || rounds.isPending)
    return <Skeleton className="m-7 h-[640px] rounded-2xl" />;
  if (!s) {
    return (
      <div className="p-8">
        <EmptyState icon={<ClipboardListIcon />} title={t('notFound')} />
      </div>
    );
  }

  const index = round ? list.findIndex((r) => r.roundId === round.roundId) : -1;
  const before =
    list
      .slice(0, index)
      .reverse()
      .find((r) => r.shown) ?? null;
  const shownRounds = list.filter((r) => r.shown);
  const ratings = (results.data?.results ?? []).filter((r) => r.kind === 'rating').slice(0, 2);
  const enpsTrend = shownRounds.filter((r) => r.enps !== null);
  /** A rating's average now minus in the round before, both as the database works them out. */
  const change = (questionId: string) => {
    const now = round?.averages[questionId];
    const then = before?.averages[questionId];
    return now !== undefined && then !== undefined ? now - then : null;
  };

  const download = async () => {
    if (!round) return;
    try {
      const data = await exporter.mutateAsync(round.roundId);
      const table = exportTable(results.data?.results ?? [], data.rows);
      const url = URL.createObjectURL(new Blob([toCsv(table)], { type: 'text/csv' }));
      const el = document.createElement('a');
      el.href = url;
      el.download = `${s.title.slice(0, 40)} - ${round.opensOn}.csv`;
      el.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t('exportFailed'));
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <Link
            href={ROUTES.surveysManage}
            className="text-subtle hover:text-foreground mb-2 flex items-center gap-1.5 text-sm"
          >
            <ArrowLeftIcon size={14} aria-hidden /> {t('back')}
          </Link>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{s.title}</h1>
          <p className="text-muted mt-1">
            {t('summary', {
              runs: s.repeatWeeks === null ? t('once') : t('every', { weeks: s.repeatWeeks }),
              who: s.audienceAll ? t('everyone') : s.audience.map((a) => a.name).join(', '),
            })}
          </p>
        </div>
        {round?.shown ? (
          <Button
            variant="outline"
            onClick={download}
            disabled={results.isPending || exporter.isPending}
          >
            <DownloadIcon size={15} aria-hidden /> {t('export')}
          </Button>
        ) : null}
      </header>

      {list.length === 0 || !round ? (
        <EmptyState icon={<ClipboardListIcon />} title={t('notOpenYet')} />
      ) : (
        <>
          {list.length > 1 ? (
            list.length <= ROUND_BUTTONS ? (
              <SegmentedControl
                aria-label={t('round')}
                defaultValue={round.roundId}
                value={round.roundId}
                onValueChange={setPicked}
                options={list.map((r) => ({ value: r.roundId, label: roundLabel(r) }))}
                className="self-start whitespace-nowrap"
              />
            ) : (
              <Select
                aria-label={t('round')}
                value={round.roundId}
                onValueChange={setPicked}
                options={[...list].reverse().map((r) => ({
                  value: r.roundId,
                  label: t('roundN', { number: r.number, label: roundLabel(r) }),
                }))}
                className="max-w-64"
              />
            )
          ) : null}

          {!round.shown ? (
            <section className="border-border bg-surface flex flex-col items-center gap-2.5 rounded-2xl border px-6 py-12 text-center">
              <EyeOffIcon size={26} className="text-subtle" aria-hidden />
              <h2 className="font-display text-lg font-semibold">
                {t('hiddenTitle', { count: round.answered })}
              </h2>
              <p className="text-muted max-w-[460px] text-sm">
                {t('hiddenBody', {
                  min: MIN_PEOPLE,
                  day: format.dateTime(parseDateOnly(round.closesOn), {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    timeZone: DATE_ONLY_TIME_ZONE,
                  }),
                  open: round.open ? 'yes' : 'no',
                })}
              </p>
            </section>
          ) : results.isPending ? (
            <Skeleton className="h-[480px] rounded-2xl" />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label={t('answered')}
                  value={t('answeredOf', { answered: round.answered, invited: round.invited })}
                  hint={t('rate', { rate: answerRate(round.answered, round.invited) })}
                />
                {round.enps !== null ? (
                  <StatCard
                    label={t('enps')}
                    value={round.enps > 0 ? `+${round.enps}` : String(round.enps)}
                    hint={
                      before?.enps !== null && before?.enps !== undefined
                        ? t('sinceLast', { change: changeText(t, round.enps - before.enps, 0) })
                        : undefined
                    }
                  />
                ) : null}
                {ratings.map((q) => {
                  const now = round.averages[q.questionId] ?? null;
                  const delta = change(q.questionId);
                  return (
                    <StatCard
                      key={q.questionId}
                      label={q.text}
                      value={
                        now === null
                          ? '—'
                          : `${format.number(now, { maximumFractionDigits: 1 })} / 5`
                      }
                      hint={
                        delta !== null
                          ? t('sinceLast', { change: changeText(t, delta, 1) })
                          : undefined
                      }
                    />
                  );
                })}
              </div>

              {enpsTrend.length >= 2 ? (
                <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
                  <h2 className="font-display text-[15px] font-semibold">{t('enpsTrend')}</h2>
                  <LineChart
                    data={enpsTrend.map((r) => ({ round: day(r.opensOn), enps: r.enps ?? 0 }))}
                    index="round"
                    series={[{ key: 'enps', name: t('enps') }]}
                    height={180}
                    curved
                  />
                </section>
              ) : null}

              <div className="grid items-start gap-4 lg:grid-cols-2">
                {(results.data?.results ?? []).map((r) => (
                  <div
                    key={r.questionId}
                    className={r.kind === 'rating' ? undefined : 'lg:col-span-2'}
                  >
                    <QuestionResult result={r} change={change(r.questionId)} />
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
