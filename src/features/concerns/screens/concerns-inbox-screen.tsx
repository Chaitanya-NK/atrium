'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  EmptyState,
  SegmentedControl,
  Skeleton,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@kineticui/ui';
import { BarChartIcon, EyeOffIcon, InboxIcon } from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { INBOX_TABS, type InboxTab } from '../constants/concerns.constants';
import { useInbox } from '../hooks/use-concerns';

/** The cases the person handles, by what's due. */
export function ConcernsInboxScreen({ canReport }: { canReport: boolean }) {
  const t = useTranslations('concerns.inbox');
  const tc = useTranslations('concerns');
  const format = useFormatter();
  const [tab, setTab] = useState<InboxTab>('open');
  const query = useInbox(tab);
  const items = query.data?.items ?? [];
  const counts = query.data?.counts;
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        {canReport ? (
          <Button asChild variant="outline">
            <Link href={ROUTES.concernsReport}>
              <BarChartIcon size={15} aria-hidden /> {t('report')}
            </Link>
          </Button>
        ) : null}
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('counts.open')} value={counts ? String(counts.open) : '–'} />
        <StatCard
          label={t('counts.waiting')}
          value={counts ? String(counts.waiting) : '–'}
          hint={t('counts.waitingHint')}
        />
        <StatCard
          label={t('counts.late')}
          value={counts ? String(counts.late) : '–'}
          hint={t('counts.lateHint')}
        />
        <StatCard
          label={t('counts.closed')}
          value={counts ? String(counts.closedQuarter) : '–'}
          hint={
            counts?.closeDays != null
              ? t('counts.closeDays', { days: counts.closeDays })
              : undefined
          }
        />
      </div>

      <SegmentedControl
        aria-label={t('tabs.label')}
        defaultValue="open"
        value={tab}
        onValueChange={(v) => setTab(v as InboxTab)}
        options={INBOX_TABS.map((k) => ({ value: k, label: t(`tabs.${k}`) }))}
        className="self-start whitespace-nowrap"
      />

      <section className="border-border bg-surface overflow-x-auto rounded-2xl border">
        {query.isPending ? (
          <Skeleton className="m-4 h-48 rounded-xl" />
        ) : items.length === 0 ? (
          <EmptyState icon={<InboxIcon />} title={t(`empty.${tab}`)} className="py-12" />
        ) : (
          <Table className="min-w-[900px]">
            <TableHead>
              <TableRow className="text-subtle text-left text-xs">
                <TableHeader className="px-5 py-3 font-medium">{t('columns.case')}</TableHeader>
                <TableHeader className="px-3 py-3 font-medium">{t('columns.kind')}</TableHeader>
                <TableHeader className="px-3 py-3 font-medium">{t('columns.from')}</TableHeader>
                <TableHeader className="px-3 py-3 font-medium">{t('columns.received')}</TableHeader>
                <TableHeader className="px-3 py-3 font-medium">{t('columns.status')}</TableHeader>
                <TableHeader className="px-3 py-3 font-medium">{t('columns.due')}</TableHeader>
                <TableHeader className="px-5 py-3 font-medium">{t('columns.handler')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="px-5 py-3">
                    <Link
                      href={ROUTES.concernManage(c.id)}
                      className="font-mono text-sm font-medium hover:underline"
                    >
                      {c.ref}
                    </Link>
                    {c.escalated ? (
                      <Badge variant="warning" className="ml-2">
                        {t('escalated')}
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="px-3 py-3 text-sm">{tc(`kinds.${c.kind}`)}</TableCell>
                  <TableCell className="px-3 py-3 text-sm">
                    {c.anonymous ? (
                      <span className="text-info flex items-center gap-1.5">
                        <EyeOffIcon size={13} aria-hidden /> {t('anonymous')}
                      </span>
                    ) : (
                      c.reporter
                    )}
                  </TableCell>
                  <TableCell className="text-muted px-3 py-3 text-sm">
                    {format.dateTime(new Date(c.receivedAt), {
                      day: 'numeric',
                      month: 'short',
                      timeZone: APP_TIME_ZONE,
                    })}
                  </TableCell>
                  <TableCell className="px-3 py-3 text-sm">{tc(`status.${c.status}`)}</TableCell>
                  <TableCell
                    className={cn(
                      'px-3 py-3 text-sm',
                      c.late ? 'text-danger' : c.dueWhat === 'ack' ? 'text-warning' : 'text-muted',
                    )}
                  >
                    {c.due
                      ? t(`due.${c.dueWhat}${c.late ? 'Late' : ''}` as 'due.ack', {
                          day: day(c.due),
                        })
                      : '–'}
                  </TableCell>
                  <TableCell className="text-muted px-5 py-3 text-sm">
                    {c.handler ?? t('nobody')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
