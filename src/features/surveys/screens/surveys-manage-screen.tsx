'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Progress,
  SegmentedControl,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@kineticui/ui';
import { ClipboardListIcon, PencilIcon, PlusIcon, RepeatIcon, TrashIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { SURVEY_STATES, type SurveyState } from '../constants/surveys.constants';
import { useDeleteSurvey, useManageSurveys, useStopSurvey } from '../hooks/use-surveys';
import type { ManageItem } from '../schemas/surveys.schema';
import { answerRate } from '../utils/surveys.utils';

type Filter = SurveyState | 'all';
const FILTERS: readonly Filter[] = ['all', ...SURVEY_STATES];
const TONE = {
  open: 'success',
  scheduled: 'info',
  draft: 'neutral',
  closed: 'outline',
} as const satisfies Record<SurveyState, string>;

/** Has a round opened? Then there's a results page (empty until 5 people answer). */
const hasResults = (s: ManageItem) =>
  s.state === 'open' || s.state === 'closed' || (s.state === 'scheduled' && s.nextOpensOn !== null);

/** HR's list of surveys: every state, how many have answered, and what can still change. */
export function SurveysManageScreen() {
  const t = useTranslations('surveys.manage');
  const ts = useTranslations('surveys');
  const format = useFormatter();
  const list = useManageSurveys();
  const stop = useStopSurvey();
  const remove = useDeleteSurvey();
  const [filter, setFilter] = useState<Filter>('all');
  const items = (list.data?.surveys ?? []).filter((s) => filter === 'all' || s.state === filter);
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  const run = async (
    work: () => Promise<{ ok: true } | { ok: false; code: string }>,
    done: string,
  ) => {
    const result = await work();
    if (!result.ok) {
      const key = `errors.${result.code}` as Parameters<typeof ts>[0];
      toast.error(ts.has(key) ? ts(key) : ts('errors.failed'));
      return;
    }
    toast.success(done);
  };

  const runs = (s: ManageItem) =>
    s.repeatWeeks === null
      ? t('once')
      : s.stopped
        ? t('stopped')
        : t('every', { weeks: s.repeatWeeks });

  const dates = (s: ManageItem) => {
    if (s.state === 'draft') return t('notScheduled');
    const range = `${day(s.opensOn)} – ${day(s.closesOn)}`;
    if (s.state === 'scheduled' && s.nextOpensOn)
      return t('nextRound', { day: day(s.nextOpensOn) });
    return s.roundNumber && s.repeatWeeks !== null
      ? t('round', { number: s.roundNumber, range })
      : range;
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button asChild>
          <Link href={ROUTES.newSurvey}>
            <PlusIcon size={15} aria-hidden /> {t('new')}
          </Link>
        </Button>
      </header>
      <SegmentedControl
        aria-label={t('show')}
        defaultValue="all"
        value={filter}
        onValueChange={(v) => setFilter(v as Filter)}
        options={FILTERS.map((f) => ({ value: f, label: t(`filters.${f}`) }))}
        className="self-start whitespace-nowrap"
      />
      {list.isPending ? (
        <Skeleton className="h-[320px] rounded-2xl" />
      ) : items.length === 0 ? (
        <EmptyState icon={<ClipboardListIcon />} title={t('empty')} />
      ) : (
        <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
          <Table className="min-w-[900px]">
            <TableHead>
              <TableRow className="text-subtle text-left text-xs">
                <TableHeader className="px-5 py-3 font-medium">{t('columns.survey')}</TableHeader>
                <TableHeader className="px-3 py-3 font-medium">{t('columns.runs')}</TableHeader>
                <TableHeader className="px-3 py-3 font-medium">{t('columns.who')}</TableHeader>
                <TableHeader className="px-3 py-3 font-medium">{t('columns.dates')}</TableHeader>
                <TableHeader className="w-[190px] px-3 py-3 font-medium">
                  {t('columns.answered')}
                </TableHeader>
                <TableHeader className="px-5 py-3 text-right font-medium">
                  <span className="sr-only">{t('columns.actions')}</span>
                </TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((s) => {
                const rate = answerRate(s.answered, s.invited);
                const counted = s.state === 'open' || s.state === 'closed';
                return (
                  <TableRow key={s.id} className="border-border border-t">
                    <TableCell className="px-5 py-3.5">
                      <div className="flex flex-col gap-0.5">
                        {hasResults(s) ? (
                          <Link
                            href={ROUTES.surveyResults(s.id)}
                            className="font-medium hover:underline"
                          >
                            {s.title}
                          </Link>
                        ) : (
                          <span className="font-medium">{s.title}</span>
                        )}
                        <span className="text-subtle text-xs">
                          {t('questions', { count: s.questions })} · {s.author}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted px-3 py-3.5">
                      <span className="flex items-center gap-1.5">
                        {s.repeatWeeks !== null ? <RepeatIcon size={13} aria-hidden /> : null}
                        {runs(s)}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted px-3 py-3.5">
                      {s.audienceAll ? t('everyone') : s.audience.map((a) => a.name).join(', ')}
                    </TableCell>
                    <TableCell className="text-muted px-3 py-3.5">{dates(s)}</TableCell>
                    <TableCell className="px-3 py-3.5">
                      {counted ? (
                        <div className="flex flex-col gap-1.5">
                          <span className="text-sm">
                            {t('answeredOf', { answered: s.answered, invited: s.invited, rate })}
                          </span>
                          <Progress value={rate} size="sm" aria-label={t('columns.answered')} />
                        </div>
                      ) : (
                        <span className="text-subtle">—</span>
                      )}
                    </TableCell>
                    <TableCell className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <Badge variant={TONE[s.state]} size="sm">
                          {t(`states.${s.state}`)}
                        </Badge>
                        {s.editable ? (
                          <Button asChild size="sm" variant="ghost" aria-label={t('edit')}>
                            <Link href={ROUTES.editSurvey(s.id)}>
                              <PencilIcon size={14} aria-hidden />
                            </Link>
                          </Button>
                        ) : null}
                        {s.repeatWeeks !== null && !s.stopped && s.state !== 'draft' ? (
                          <ConfirmDialog
                            trigger={
                              <Button size="sm" variant="ghost">
                                {t('stop')}
                              </Button>
                            }
                            title={t('stopTitle', { title: s.title })}
                            description={t('stopBody')}
                            confirmLabel={t('stop')}
                            onConfirm={() => run(() => stop.mutateAsync(s.id), t('stopped'))}
                          />
                        ) : null}
                        {s.editable ? (
                          <ConfirmDialog
                            trigger={
                              <Button size="sm" variant="ghost" aria-label={t('delete')}>
                                <TrashIcon size={14} aria-hidden />
                              </Button>
                            }
                            title={t('deleteTitle', { title: s.title })}
                            description={t('deleteBody')}
                            confirmLabel={t('delete')}
                            tone="destructive"
                            onConfirm={() => run(() => remove.mutateAsync(s.id), t('deleted'))}
                          />
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <p className="text-subtle text-xs">{t('footnote')}</p>
    </div>
  );
}
