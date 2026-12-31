'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Accordion,
  AccordionItem,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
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
import {
  BookCheckIcon,
  BookOpenIcon,
  ChevronDownIcon,
  PencilIcon,
  PlusIcon,
} from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { EntryRow } from '../components/entry-row';
import { KB_KINDS, type KbSpace, type KbState } from '../constants/knowledge.constants';
import { useEntries, useEntryAction, useSpaces } from '../hooks/use-knowledge';
import type { EntryItem } from '../schemas/knowledge.schema';
import { helpfulShare, readingMinutes } from '../utils/knowledge.utils';

const TONE = {
  published: 'success',
  review: 'warning',
  draft: 'neutral',
} as const satisfies Record<KbState, string>;

export function SpaceScreen({ space }: { space: KbSpace }) {
  const t = useTranslations('knowledge');
  const router = useRouter();
  const spaces = useSpaces();
  const entries = useEntries(space);
  const canEdit = spaces.data?.spaces.find((s) => s.space === space)?.canEdit ?? false;
  const [tab, setTab] = useState<'read' | 'manage'>('read');
  const all = entries.data?.entries ?? [];

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <nav className="text-subtle text-sm">
        <Link href={ROUTES.knowledge} className="hover:text-foreground">
          {t('title')}
        </Link>
      </nav>
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            {t(`spaces.${space}.name`)}
          </h1>
          <p className="text-muted mt-1">
            {t(`spaces.${space}.about`)} {t('writtenBy', { team: t(`spaces.${space}.name`) })}
          </p>
        </div>
        {canEdit ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button>
                <PlusIcon size={15} aria-hidden /> {t('new')}
                <ChevronDownIcon size={14} aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {KB_KINDS.map((kind) => (
                <DropdownMenuItem
                  key={kind}
                  onSelect={() => router.push(ROUTES.newKnowledgeEntry(space, kind))}
                >
                  {t(`newKind.${kind}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </header>

      {canEdit ? (
        <SegmentedControl
          aria-label={t('view')}
          defaultValue="read"
          value={tab}
          onValueChange={(v) => setTab(v as 'read' | 'manage')}
          options={[
            { value: 'read', label: t('read') },
            { value: 'manage', label: t('manage') },
          ]}
          className="self-start whitespace-nowrap"
        />
      ) : null}

      {entries.isPending ? (
        <Skeleton className="h-[420px] rounded-2xl" />
      ) : tab === 'manage' && canEdit ? (
        <ManageTable entries={all} />
      ) : (
        <ReadView space={space} entries={all.filter((e) => e.state !== 'draft')} />
      )}
    </div>
  );
}

function ReadView({ space, entries }: { space: KbSpace; entries: EntryItem[] }) {
  const t = useTranslations('knowledge');
  const format = useFormatter();
  const docs = entries.filter((e) => e.kind !== 'faq');
  const faqs = entries.filter((e) => e.kind === 'faq');
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  if (entries.length === 0) {
    return <EmptyState icon={<BookOpenIcon />} title={t('emptySpace')} />;
  }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="border-border bg-surface flex flex-col rounded-2xl border p-5">
        <h2 className="text-subtle mb-2 font-mono text-[10px] tracking-widest uppercase">
          {t('articles')}
        </h2>
        {docs.length === 0 ? (
          <p className="text-subtle text-sm">{t('noArticles')}</p>
        ) : (
          docs.map((e) => (
            <EntryRow
              key={e.id}
              id={e.id}
              kind={e.kind}
              title={e.title}
              meta={
                e.kind === 'file'
                  ? t('fileMeta', { count: e.files })
                  : [
                      t('minutes', { count: readingMinutes(e.words) }),
                      e.reviewedOn ? t('reviewed', { day: day(e.reviewedOn) }) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
              }
            />
          ))
        )}
      </section>
      <div className="flex flex-col gap-5">
        <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
          <h2 className="text-subtle font-mono text-[10px] tracking-widest uppercase">
            {t('quickAnswers')}
          </h2>
          {faqs.length === 0 ? (
            <p className="text-subtle text-sm">{t('noFaqs')}</p>
          ) : (
            <Accordion type="single" collapsible>
              {faqs.map((f) => (
                <AccordionItem key={f.id} value={f.id} title={f.title}>
                  <p className="text-muted text-sm leading-relaxed whitespace-pre-line">
                    {f.answer}
                  </p>
                  <Link
                    href={ROUTES.knowledgeEntry(f.id)}
                    className="text-subtle hover:text-foreground mt-2 inline-block text-xs"
                  >
                    {t('openFaq')}
                  </Link>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </section>
        {space === 'hr' ? (
          <Link
            href={ROUTES.policies}
            className="border-border bg-surface hover:border-border-strong flex items-center gap-3 rounded-2xl border p-5 transition-colors"
          >
            <BookCheckIcon size={18} className="text-subtle" aria-hidden />
            <span className="flex flex-col">
              <span className="text-sm font-medium">{t('policiesTitle')}</span>
              <span className="text-subtle text-xs">{t('policiesHint')}</span>
            </span>
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function ManageTable({ entries }: { entries: EntryItem[] }) {
  const t = useTranslations('knowledge');
  const format = useFormatter();
  const reviewed = useEntryAction('markReviewed');
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  const markReviewed = async (id: string) => {
    const result = await reviewed.mutateAsync(id);
    if (result.ok) toast.success(t('markedReviewed'));
    else toast.error(t('errors.failed'));
  };

  if (entries.length === 0) {
    return <EmptyState icon={<BookOpenIcon />} title={t('emptySpace')} />;
  }
  return (
    <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
      <Table className="min-w-[900px]">
        <TableHead>
          <TableRow className="text-subtle text-left text-xs">
            <TableHeader className="px-5 py-3 font-medium">{t('columns.entry')}</TableHeader>
            <TableHeader className="px-3 py-3 font-medium">{t('columns.who')}</TableHeader>
            <TableHeader className="px-3 py-3 font-medium">{t('columns.helpful')}</TableHeader>
            <TableHeader className="px-3 py-3 font-medium">{t('columns.reads')}</TableHeader>
            <TableHeader className="px-3 py-3 font-medium">{t('columns.review')}</TableHeader>
            <TableHeader className="px-5 py-3 text-right font-medium">
              <span className="sr-only">{t('columns.actions')}</span>
            </TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {entries.map((e) => {
            const share = helpfulShare(e.helpful, e.helpful + e.notHelpful);
            return (
              <TableRow key={e.id} className="border-border border-t">
                <TableCell className="px-5 py-3">
                  <div className="flex flex-col gap-0.5">
                    <Link
                      href={ROUTES.knowledgeEntry(e.id)}
                      className="font-medium hover:underline"
                    >
                      {e.title}
                    </Link>
                    <span className="text-subtle text-xs">
                      {t(`kinds.${e.kind}`)} · {e.owner}
                      {e.hasDraft ? ` · ${t('hasDraft')}` : ''}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-muted px-3 py-3">
                  {e.audienceAll ? t('everyone') : e.audience.map((a) => a.name).join(', ')}
                </TableCell>
                <TableCell className="text-muted px-3 py-3">
                  {share === null
                    ? '—'
                    : t('helpfulOf', { share, votes: e.helpful + e.notHelpful })}
                </TableCell>
                <TableCell className="text-muted px-3 py-3">{e.reads}</TableCell>
                <TableCell
                  className={
                    e.state === 'review' ? 'text-warning px-3 py-3' : 'text-muted px-3 py-3'
                  }
                >
                  {e.reviewDue
                    ? e.state === 'review'
                      ? t('overdue', { day: day(e.reviewDue) })
                      : t('due', { day: day(e.reviewDue) })
                    : '—'}
                </TableCell>
                <TableCell className="px-5 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <Badge variant={TONE[e.state]} size="sm">
                      {t(`states.${e.state}`)}
                    </Badge>
                    {e.state === 'review' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => markReviewed(e.id)}
                        disabled={reviewed.isPending}
                      >
                        {t('markReviewed')}
                      </Button>
                    ) : null}
                    <Button asChild size="sm" variant="ghost" aria-label={t('edit')}>
                      <Link href={ROUTES.editKnowledgeEntry(e.id)}>
                        <PencilIcon size={14} aria-hidden />
                      </Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
