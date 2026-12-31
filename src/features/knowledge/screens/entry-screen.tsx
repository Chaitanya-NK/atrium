'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, ConfirmDialog, EmptyState, Skeleton, toast } from '@kineticui/ui';
import {
  AlertTriangleIcon,
  BookCheckIcon,
  BookOpenIcon,
  CheckIcon,
  PencilIcon,
  TrashIcon,
} from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { ArticleBody } from '../components/article-body';
import { FilesList } from '../components/files-list';
import { HelpfulVote } from '../components/helpful-vote';
import { VersionsCard } from '../components/versions-card';
import { useEntry, useEntryAction } from '../hooks/use-knowledge';
import { helpfulShare, readingMinutes } from '../utils/knowledge.utils';

export function EntryScreen({ id }: { id: string }) {
  const t = useTranslations('knowledge');
  const te = useTranslations('knowledge.entry');
  const format = useFormatter();
  const router = useRouter();
  const query = useEntry(id);
  const reviewed = useEntryAction('markReviewed');
  const remove = useEntryAction('remove');
  const e = query.data?.entry;
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  if (query.isPending) return <Skeleton className="m-7 h-[640px] rounded-2xl" />;
  if (!e) {
    return (
      <div className="p-8">
        <EmptyState icon={<BookOpenIcon />} title={te('notFound')} />
      </div>
    );
  }

  const overdue = e.reviewDue !== null && e.reviewDue <= new Date().toISOString().slice(0, 10);
  const share = helpfulShare(e.helpful, e.helpful + e.notHelpful);

  const markReviewed = async () => {
    const result = await reviewed.mutateAsync(e.id);
    if (result.ok) toast.success(t('markedReviewed'));
    else toast.error(t('errors.failed'));
  };
  const deleteEntry = async () => {
    const result = await remove.mutateAsync(e.id);
    if (!result.ok) {
      toast.error(t('errors.failed'));
      return;
    }
    toast.success(te('deleted'));
    router.push(ROUTES.knowledgeSpace(e.space));
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <nav className="text-subtle flex gap-2 text-sm">
        <Link href={ROUTES.knowledge} className="hover:text-foreground">
          {t('title')}
        </Link>
        <span>/</span>
        <Link href={ROUTES.knowledgeSpace(e.space)} className="hover:text-foreground">
          {t(`spaces.${e.space}.name`)}
        </Link>
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="flex max-w-[760px] min-w-0 flex-col gap-4">
          {!e.published ? (
            <p className="bg-surface-raised text-muted rounded-xl px-4 py-2.5 text-sm">
              {te('draftNotice')}
            </p>
          ) : e.canEdit && e.hasDraft ? (
            <p className="bg-info-soft text-info rounded-xl px-4 py-2.5 text-sm">
              {te('hasDraftNotice')}
            </p>
          ) : null}
          <header className="flex flex-col gap-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-balance">
              {e.title}
            </h1>
            <p className="text-subtle text-sm">
              {[
                te('by', { name: e.owner, team: t(`spaces.${e.space}.name`) }),
                e.kind === 'article' ? t('minutes', { count: readingMinutes(e.words) }) : null,
                e.reviewedOn ? t('reviewed', { day: day(e.reviewedOn) }) : null,
                e.version > 0 ? te('version', { version: e.version }) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </header>

          {e.kind === 'article' ? (
            <ArticleBody html={e.body} />
          ) : e.body ? (
            <p className="text-[15px] leading-relaxed whitespace-pre-line">{e.body}</p>
          ) : null}

          {e.files.length > 0 ? (
            <div className="flex flex-col gap-2">
              <h2 className="text-subtle text-xs font-medium">{te('files')}</h2>
              <FilesList files={e.files} />
            </div>
          ) : null}

          {e.published ? <HelpfulVote key={String(e.myVote)} id={e.id} myVote={e.myVote} /> : null}
        </article>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-5">
          {e.canEdit ? (
            <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4">
              {overdue ? (
                <p className="text-warning flex items-start gap-2 text-sm">
                  <AlertTriangleIcon size={15} className="mt-0.5 shrink-0" aria-hidden />
                  {te('reviewDue', { day: day(e.reviewDue ?? '') })}
                </p>
              ) : e.reviewDue ? (
                <p className="text-subtle text-xs">{te('nextReview', { day: day(e.reviewDue) })}</p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <Link href={ROUTES.editKnowledgeEntry(e.id)}>
                    <PencilIcon size={14} aria-hidden /> {t('edit')}
                  </Link>
                </Button>
                {e.published ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={markReviewed}
                    disabled={reviewed.isPending}
                  >
                    <CheckIcon size={14} aria-hidden /> {t('markReviewed')}
                  </Button>
                ) : null}
                <ConfirmDialog
                  trigger={
                    <Button size="sm" variant="ghost" aria-label={te('delete')}>
                      <TrashIcon size={14} aria-hidden />
                    </Button>
                  }
                  title={te('deleteTitle', { title: e.title })}
                  description={te('deleteBody')}
                  confirmLabel={te('delete')}
                  tone="destructive"
                  onConfirm={deleteEntry}
                />
              </div>
              {e.published ? (
                <p className="text-subtle text-xs">
                  {share === null
                    ? te('noVotes')
                    : t('helpfulOf', { share, votes: e.helpful + e.notHelpful })}
                  {' · '}
                  {e.audienceAll ? t('everyone') : e.audience.map((a) => a.name).join(', ')}
                </p>
              ) : null}
            </section>
          ) : null}
          {e.policy ? (
            <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-4">
              <h2 className="text-subtle font-mono text-[10px] tracking-widest uppercase">
                {te('related')}
              </h2>
              <Link
                href={ROUTES.policy(e.policy.id)}
                className="flex items-center gap-2 text-sm hover:underline"
              >
                <BookCheckIcon size={14} className="text-subtle" aria-hidden /> {e.policy.title}
              </Link>
            </section>
          ) : null}
          {e.canEdit && e.version > 0 ? <VersionsCard id={e.id} current={e.version} /> : null}
        </aside>
      </div>
    </div>
  );
}
