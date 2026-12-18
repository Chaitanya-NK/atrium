'use client';

import { Fragment, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Combobox, EmptyState, Skeleton } from '@kineticui/ui';
import { TreeIcon } from '@kineticui/icons';
import { useMyProfile } from '@/features/people';
import { OrgPersonCard } from '../components/org-person-card';
import { OrgPersonPanel } from '../components/org-person-panel';
import { ORG_PERSON_PARAM } from '../constants/org.constants';
import { useOrgChart } from '../hooks/use-org-chart';
import { indexOrg, levelsFor, pathTo, reportsOf, teamSize } from '../utils/org-chart.utils';

/** The org chart, one row per level: click a person to open their reports below. */
export function OrgChartScreen() {
  const t = useTranslations('org.chart');
  const chart = useOrgChart();
  const me = useMyProfile().data?.employeeId;
  const asked = useSearchParams().get(ORG_PERSON_PARAM);
  // null until someone clicks: then it's the open path, top first.
  const [picked, setPicked] = useState<string[] | null>(null);

  const index = useMemo(() => indexOrg(chart.data?.people ?? []), [chart.data]);

  // Before any click: the person in ?person=, else you, else just the top row.
  const path = useMemo(() => {
    if (picked) return picked;
    for (const id of [asked, me]) {
      const found = id ? pathTo(index, id) : [];
      if (found.length) return found;
    }
    return index.roots.length === 1 ? [index.roots[0]!.id] : [];
  }, [picked, asked, me, index]);

  const open = (ids: string[]) => {
    setPicked(ids);
    const last = ids.at(-1);
    // In the URL, so a reload or a shared link opens the same place.
    if (last)
      window.history.replaceState(
        null,
        '',
        `?${new URLSearchParams({ [ORG_PERSON_PARAM]: last })}`,
      );
  };

  const levels = levelsFor(index, path);
  const selectedId = path.at(-1);
  const selected = selectedId ? index.byId.get(selectedId) : undefined;
  const options = useMemo(
    () => (chart.data?.people ?? []).map((p) => ({ value: p.id, label: `${p.name} · ${p.title}` })),
    [chart.data],
  );

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Combobox
          aria-label={t('find')}
          options={options}
          // Only for finding: it jumps to the person and stays empty, ready for the next search.
          value=""
          onValueChange={(id) => id && open(pathTo(index, id))}
          placeholder={t('find')}
          searchPlaceholder={t('findPlaceholder')}
          emptyText={t('noMatch')}
          className="w-72"
        />
      </header>

      {chart.isPending ? (
        <Skeleton className="h-[480px] rounded-2xl" />
      ) : chart.isError || index.roots.length === 0 ? (
        <EmptyState
          icon={<TreeIcon />}
          title={chart.isError ? t('errorTitle') : t('emptyTitle')}
          description={chart.isError ? t('errorDescription') : t('emptyDescription')}
        />
      ) : (
        <>
          <div className="border-border bg-surface overflow-x-auto rounded-2xl border p-6">
            {levels.map((level, depth) => {
              const parent = level.parentId ? index.byId.get(level.parentId) : undefined;
              return (
                <Fragment key={level.parentId ?? 'top'}>
                  {parent ? (
                    <div className="flex items-center gap-3 py-3.5" role="presentation">
                      <span className="bg-border h-px flex-1" />
                      <span className="text-subtle text-xs whitespace-nowrap">
                        {t('levelCaption', { name: parent.name, count: level.people.length })}
                      </span>
                      <span className="bg-border h-px flex-1" />
                    </div>
                  ) : null}
                  <ul
                    className="flex flex-wrap justify-center gap-2.5"
                    aria-label={
                      parent
                        ? t('levelCaption', { name: parent.name, count: level.people.length })
                        : t('top')
                    }
                  >
                    {level.people.map((person) => (
                      <li key={person.id}>
                        <OrgPersonCard
                          person={person}
                          reportCount={reportsOf(index, person.id).length}
                          selected={person.id === selectedId}
                          open={path[depth] === person.id}
                          isMe={person.id === me}
                          onSelect={() => open([...path.slice(0, depth), person.id])}
                        />
                      </li>
                    ))}
                  </ul>
                </Fragment>
              );
            })}
          </div>

          {selected ? (
            <OrgPersonPanel
              person={selected}
              manager={selected.managerId ? index.byId.get(selected.managerId) : undefined}
              direct={reportsOf(index, selected.id).length}
              total={teamSize(index, selected.id)}
            />
          ) : null}
          <p className="text-subtle text-xs">{t('footnote')}</p>
        </>
      )}
    </div>
  );
}
