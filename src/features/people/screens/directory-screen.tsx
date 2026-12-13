'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { EmptyState, PageHeader, Pagination, SearchInput, SkeletonCard } from '@kineticui/ui';
import { UsersIcon } from '@kineticui/icons';
import { SEARCH_DEBOUNCE_MS } from '@/shared/constants/app.constants';
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value';
import { PersonCard } from '../components/person-card';
import { PEOPLE_PAGE_SIZE, PEOPLE_SKELETON_COUNT } from '../constants/people.constants';
import { useDirectory } from '../hooks/use-directory';

export function DirectoryScreen() {
  const t = useTranslations('people.directory');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const directory = useDirectory(debouncedSearch, page);

  const total = directory.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PEOPLE_PAGE_SIZE));

  function handleSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  return (
    <div className="flex flex-col gap-6 p-8">
      <PageHeader title={t('title')} description={t('description')} />

      <SearchInput
        value={search}
        onValueChange={handleSearch}
        placeholder={t('searchPlaceholder')}
        meta={directory.data ? t('count', { count: total }) : undefined}
      />

      {directory.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: PEOPLE_SKELETON_COUNT }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : directory.isError ? (
        <EmptyState
          icon={<UsersIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : directory.data.people.length === 0 ? (
        <EmptyState
          icon={<UsersIcon />}
          title={t('emptyTitle')}
          description={t('emptyDescription', { search: debouncedSearch })}
        />
      ) : (
        <ul
          className={`grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3 ${
            directory.isPlaceholderData ? 'opacity-60' : ''
          }`}
        >
          {directory.data.people.map((person) => (
            <li key={person.id}>
              <PersonCard person={person} />
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 ? (
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      ) : null}
    </div>
  );
}
