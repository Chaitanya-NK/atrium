'use client';

import Link from 'next/link';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { Skeleton } from '@kineticui/ui';
import { ROUTES } from '@/shared/constants/routes';
import { EntryRow } from '../components/entry-row';
import { SPACE_ICON, SPACE_TONE } from '../components/space-meta';
import { useFeed, useSpaces } from '../hooks/use-knowledge';
import { helpfulShare } from '../utils/knowledge.utils';

export function KnowledgeScreen() {
  const t = useTranslations('knowledge');
  const format = useFormatter();
  const now = useNow();
  const spaces = useSpaces();
  const popular = useFeed('popular');
  const recent = useFeed('recent');

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>

      {spaces.isPending ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {(spaces.data?.spaces ?? []).map((s) => {
            const Icon = SPACE_ICON[s.space];
            return (
              <Link
                key={s.space}
                href={ROUTES.knowledgeSpace(s.space)}
                className="border-border bg-surface hover:border-border-strong flex flex-col gap-2.5 rounded-2xl border p-5 transition-colors"
              >
                <span
                  className={cn(
                    'flex size-10 items-center justify-center rounded-xl',
                    SPACE_TONE[s.space],
                  )}
                >
                  <Icon size={20} aria-hidden />
                </span>
                <span className="font-display text-lg font-semibold">
                  {t(`spaces.${s.space}.name`)}
                </span>
                <span className="text-muted text-sm">{t(`spaces.${s.space}.about`)}</span>
                <span className="text-subtle text-xs">
                  {t('counts', { articles: s.articles, faqs: s.faqs, files: s.files })}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="border-border bg-surface flex flex-col rounded-2xl border p-5">
          <h2 className="text-subtle mb-2 font-mono text-[10px] tracking-widest uppercase">
            {t('mostRead')}
          </h2>
          {popular.isPending ? (
            <Skeleton className="h-48 rounded-xl" />
          ) : (popular.data?.items ?? []).length === 0 ? (
            <p className="text-subtle text-sm">{t('nothingYet')}</p>
          ) : (
            (popular.data?.items ?? []).map((e) => {
              const share = helpfulShare(e.helpful, e.votes);
              return (
                <EntryRow
                  key={e.id}
                  id={e.id}
                  kind={e.kind}
                  title={e.title}
                  meta={[
                    t(`spaces.${e.space}.name`),
                    t('reads', { count: e.reads }),
                    share !== null ? t('helpfulShare', { share }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                />
              );
            })
          )}
        </section>
        <section className="border-border bg-surface flex flex-col rounded-2xl border p-5">
          <h2 className="text-subtle mb-2 font-mono text-[10px] tracking-widest uppercase">
            {t('recentlyUpdated')}
          </h2>
          {recent.isPending ? (
            <Skeleton className="h-48 rounded-xl" />
          ) : (recent.data?.items ?? []).length === 0 ? (
            <p className="text-subtle text-sm">{t('nothingYet')}</p>
          ) : (
            (recent.data?.items ?? []).map((e) => (
              <EntryRow
                key={e.id}
                id={e.id}
                kind={e.kind}
                title={e.title}
                meta={[
                  t(`spaces.${e.space}.name`),
                  e.publishedAt
                    ? t('updatedBy', {
                        when: format.relativeTime(new Date(e.publishedAt), now),
                        name: e.byName ?? '',
                      })
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
            ))
          )}
        </section>
      </div>
    </div>
  );
}
