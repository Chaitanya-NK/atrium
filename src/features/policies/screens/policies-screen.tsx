'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, Chip, ChipGroup, EmptyState, SearchInput, Skeleton } from '@kineticui/ui';
import { FileTextIcon, SettingsIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { PolicyCard } from '../components/policy-card';
import { POLICY_CATEGORIES } from '../constants/policies.constants';
import { PolicyState } from '../enums/policies.enums';
import { usePolicies } from '../hooks/use-policies';
import { sortPolicies } from '../utils/policies.utils';

const ALL = 'all';
const DUE = 'due';

/** The policy library: everything that applies to you, and which ones need your OK. */
export function PoliciesScreen() {
  const t = useTranslations('policies');
  const tc = useTranslations('policies.categories');
  const list = usePolicies();
  const [filter, setFilter] = useState<string>(ALL);
  const [search, setSearch] = useState('');

  const policies = useMemo(() => sortPolicies(list.data?.policies ?? []), [list.data]);
  const due = policies.filter((p) => p.state === PolicyState.Due);
  const categories = POLICY_CATEGORIES.filter((c) => policies.some((p) => p.category === c));
  const needle = search.trim().toLowerCase();
  const shown = policies.filter(
    (p) =>
      (filter === ALL || (filter === DUE ? p.state === PolicyState.Due : p.category === filter)) &&
      (!needle || p.title.toLowerCase().includes(needle)),
  );
  const first = due[0];

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        {list.data?.canManage ? (
          <Button asChild variant="outline">
            <Link href={ROUTES.managePolicies}>
              <SettingsIcon size={16} aria-hidden /> {t('manageLink')}
            </Link>
          </Button>
        ) : null}
      </header>

      {list.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : list.isError ? (
        <EmptyState icon={<FileTextIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : policies.length === 0 ? (
        <EmptyState icon={<FileTextIcon />} title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <>
          {first ? (
            <section className="border-accent/40 bg-accent/10 flex flex-wrap items-center gap-4 rounded-2xl border px-5 py-4">
              <FileTextIcon size={22} className="text-accent" aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{t('banner.title', { count: due.length })}</span>
                <span className="text-muted text-sm">{t('banner.body')}</span>
              </span>
              <Button asChild size="sm">
                <Link href={ROUTES.policy(first.id)}>
                  {t('banner.start', { title: first.title })}
                </Link>
              </Button>
            </section>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              aria-label={t('search')}
              placeholder={t('search')}
              value={search}
              onValueChange={setSearch}
              className="max-w-[320px] min-w-[220px] flex-1"
            />
            <ChipGroup
              aria-label={t('filtersLabel')}
              value={[filter]}
              onValueChange={([next]) => next && setFilter(next)}
              allowDeselect={false}
            >
              <Chip value={ALL} size="sm">
                {t('filters.all')}
              </Chip>
              {due.length > 0 ? (
                <Chip value={DUE} size="sm">
                  {t('filters.due', { count: due.length })}
                </Chip>
              ) : null}
              {categories.map((c) => (
                <Chip key={c} value={c} size="sm">
                  {tc(c)}
                </Chip>
              ))}
            </ChipGroup>
          </div>

          {shown.length === 0 ? (
            <p className="text-muted py-10 text-center text-sm">{t('noMatch')}</p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5">
              {shown.map((p) => (
                <PolicyCard key={p.id} policy={p} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
