'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, Skeleton } from '@kineticui/ui';
import { ChevronLeftIcon, ListChecksIcon, PlusIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { OwnerBadge } from '../components/owner-badge';
import { TemplateTaskDialog } from '../components/template-task-dialog';
import { useDayLabels } from '../hooks/use-day-labels';
import { useTemplates } from '../hooks/use-onboarding';
import type { Template, TemplateTask } from '../schemas/onboarding.schema';
import { groupByPhase } from '../utils/onboarding.utils';

const COMPANY = 'company';
const keyOf = (t: Template) => t.departmentId ?? COMPANY;

/** The company's checklist and each department's extras. */
export function TemplatesScreen({ today }: { today: string }) {
  const t = useTranslations('onboarding.templates');
  const tp = useTranslations('onboarding.phase');
  const tl = useTranslations('onboarding.link');
  const days = useDayLabels(today);
  const templates = useTemplates();
  const [picked, setPicked] = useState(COMPANY);
  const [editing, setEditing] = useState<{
    departmentId: string | null;
    templateName: string;
    task: TemplateTask | null;
  } | null>(null);

  const list = templates.data?.templates ?? [];
  const current = list.find((x) => keyOf(x) === picked) ?? list[0];
  const nameOf = (x: Template) => x.name ?? t('company');
  const companyCount = list.find((x) => x.departmentId === null)?.tasks.length ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <Link
        href={ROUTES.onboarding}
        className="text-muted hover:text-foreground flex w-fit items-center gap-1 text-sm"
      >
        <ChevronLeftIcon size={15} aria-hidden /> {t('back')}
      </Link>
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>

      {templates.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : templates.isError || !current ? (
        <EmptyState
          icon={<ListChecksIcon />}
          title={t('errorTitle')}
          description={t('errorBody')}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <nav
            aria-label={t('listLabel')}
            className="border-border bg-surface flex h-fit flex-col gap-1 rounded-2xl border p-2"
          >
            {list.map((x) => {
              const active = keyOf(x) === keyOf(current);
              return (
                <button
                  key={`tpl-${keyOf(x)}`}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => setPicked(keyOf(x))}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-sm ${
                    active ? 'bg-surface-raised font-medium' : 'text-muted hover:bg-surface-raised'
                  }`}
                >
                  <span>{nameOf(x)}</span>
                  <span className="text-subtle font-mono text-xs">
                    {x.departmentId === null
                      ? t('taskCount', { count: x.tasks.length })
                      : `+${x.tasks.length}`}
                  </span>
                </button>
              );
            })}
          </nav>

          <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1">
                <h2 className="font-medium">{nameOf(current)}</h2>
                <p className="text-subtle text-xs">
                  {current.departmentId === null
                    ? t('companyHint', { count: current.tasks.length })
                    : t('departmentHint', {
                        count: current.tasks.length,
                        total: companyCount + current.tasks.length,
                        name: nameOf(current),
                      })}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() =>
                  setEditing({
                    departmentId: current.departmentId,
                    templateName: nameOf(current),
                    task: null,
                  })
                }
              >
                <PlusIcon size={15} aria-hidden /> {t('addTask')}
              </Button>
            </div>

            {current.tasks.length === 0 ? (
              <EmptyState
                icon={<ListChecksIcon />}
                title={t('emptyTitle', { name: nameOf(current) })}
                description={t('emptyBody')}
              />
            ) : (
              groupByPhase(current.tasks).map((group) => (
                <div key={`phase-${group.phase}`} className="flex flex-col gap-2">
                  <h3 className="text-subtle font-mono text-xs tracking-wider uppercase">
                    {tp(group.phase)}
                  </h3>
                  <ul className="border-border rounded-xl border">
                    {group.tasks.map((task) => (
                      <li key={task.id} className="border-border border-b last:border-b-0">
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              departmentId: current.departmentId,
                              templateName: nameOf(current),
                              task,
                            })
                          }
                          className="hover:bg-surface-raised flex w-full items-center gap-4 px-4 py-3 text-left"
                        >
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="font-medium">{task.title}</span>
                            <span className="truncate text-xs">
                              <span className={task.joinerSees ? 'text-success' : 'text-subtle'}>
                                {task.joinerSees ? t('joinerSees') : t('teamOnly')}
                              </span>
                              <span className="text-subtle">
                                {[
                                  task.link
                                    ? t('ticksItself', { what: task.link, label: tl(task.link) })
                                    : null,
                                  task.hint,
                                ]
                                  .filter(Boolean)
                                  .map((x) => ` · ${x}`)
                                  .join('')}
                              </span>
                            </span>
                          </span>
                          <span className="w-24 shrink-0">
                            <OwnerBadge owner={task.owner} />
                          </span>
                          <span className="text-muted w-28 shrink-0 text-right text-sm">
                            {days.templateDue(task.dueDays)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      <TemplateTaskDialog editing={editing} today={today} onClose={() => setEditing(null)} />
    </div>
  );
}
