'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { Button, Checkbox, EmptyState, Skeleton, Tabs, TabsList, TabsTrigger } from '@kineticui/ui';
import { KanbanIcon, PlusIcon } from '@kineticui/icons';
import { ProjectCard } from '../components/project-card';
import { ProjectFormDialog } from '../components/project-form-dialog';
import { ProjectTimeline } from '../components/project-timeline';
import { ProjectsFilter, ProjectsView, ProjectStatus } from '../enums/projects.enums';
import { useProjects } from '../hooks/use-projects';
import { filterCounts, matchesFilter } from '../utils/projects.utils';

const ViewParamSchema = z.enum(ProjectsView).catch(ProjectsView.Cards);

export function ProjectsScreen({ today }: { today: string }) {
  const t = useTranslations('projects');
  const params = useSearchParams();
  const list = useProjects();
  const [view, setView] = useState(ViewParamSchema.parse(params.get('view')));
  const [filter, setFilter] = useState(ProjectsFilter.Open);
  const [onlyMine, setOnlyMine] = useState(false);
  const [creating, setCreating] = useState(false);
  const data = list.data;

  const choose = (next: ProjectsView) => {
    setView(next);
    window.history.replaceState(null, '', `?view=${next}`);
  };

  const projects = useMemo(() => data?.projects ?? [], [data]);
  const counts = useMemo(() => filterCounts(projects), [projects]);
  const shown = projects.filter((p) => matchesFilter(p, filter) && (!onlyMine || p.isMine));
  const open = projects.filter((p) => p.status !== ProjectStatus.Completed);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">
            {open.length > 0
              ? t('summary', {
                  open: open.length,
                  clients: open.filter((p) => p.client).length,
                })
              : t('summaryEmpty')}
          </p>
        </div>
        <Tabs
          defaultValue={ProjectsView.Cards}
          value={view}
          onValueChange={(v) => choose(v as ProjectsView)}
          variant="pill"
        >
          <TabsList aria-label={t('viewLabel')}>
            <TabsTrigger value={ProjectsView.Cards}>{t('views.cards')}</TabsTrigger>
            <TabsTrigger value={ProjectsView.Timeline}>{t('views.timeline')}</TabsTrigger>
          </TabsList>
        </Tabs>
        {data?.canCreate ? (
          <Button onClick={() => setCreating(true)}>
            <PlusIcon size={16} aria-hidden /> {t('newProject')}
          </Button>
        ) : null}
      </header>

      {list.isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : list.isError || !data ? (
        <EmptyState
          icon={<KanbanIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<KanbanIcon />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <Tabs
              defaultValue={ProjectsFilter.Open}
              value={filter}
              onValueChange={(v) => setFilter(v as ProjectsFilter)}
              variant="pill"
            >
              <TabsList aria-label={t('filterLabel')} className="flex-wrap">
                {Object.values(ProjectsFilter).map((f) => (
                  <TabsTrigger key={f} value={f} className="whitespace-nowrap">
                    {t(`filters.${f}`)}
                    <span className="text-subtle ml-1.5 text-xs">{counts[f]}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <span className="flex-1" />
            <Checkbox
              label={t('onlyMine')}
              checked={onlyMine}
              onCheckedChange={(checked) => setOnlyMine(checked === true)}
            />
          </div>

          {shown.length === 0 ? (
            <EmptyState
              icon={<KanbanIcon />}
              title={t('nothingHere')}
              description={onlyMine ? t('nothingHereMine') : t('nothingHereAll')}
            />
          ) : view === ProjectsView.Timeline ? (
            <ProjectTimeline projects={shown} today={today} />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {shown.map((project) => (
                <li key={project.id} className="flex">
                  <ProjectCard project={project} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {data?.canCreate ? (
        <ProjectFormDialog
          project={null}
          today={today}
          open={creating}
          onOpenChange={setCreating}
        />
      ) : null}
    </div>
  );
}
