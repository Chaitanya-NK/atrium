'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Gantt } from '@kineticui/ui';
import { ROUTES } from '@/shared/constants/routes';
import type { ProjectSummary } from '../schemas/projects.schema';
import { fitDayWidth, timelineBars, timelineDays } from '../utils/projects.utils';

/** The project names column, in px. Keep in step with LABEL_COLUMN below. */
const LABEL_WIDTH = 256;
const LABEL_COLUMN = '[&>div:first-child]:w-64';

/**
 * Kinetic's Gantt labels every day; squeezed to fit, only the month names stay readable, so
 * the day numbers and its "Task" heading are hidden.
 */
const QUIET_HEADINGS =
  '[&>div:first-child>div:first-child]:invisible [&_.h-12_span.font-mono]:hidden';

/** Kinetic's Gantt, one bar per project, squeezed so every project fits without scrolling. */
export function ProjectTimeline({
  projects,
  today,
}: {
  projects: readonly ProjectSummary[];
  today: string;
}) {
  const t = useTranslations('projects');
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const bars = timelineBars(projects, today);
  // The border takes 2px; the rest beside the names is for the days.
  const dayWidth = fitDayWidth(width - LABEL_WIDTH - 2, timelineDays(bars));

  return (
    <div ref={box} className="flex flex-col gap-2">
      {width > 0 ? (
        <Gantt
          tasks={bars}
          today={today}
          dayWidth={dayWidth}
          onTaskClick={(task) => router.push(ROUTES.project(task.id))}
          className={`${LABEL_COLUMN} ${QUIET_HEADINGS}`}
        />
      ) : null}
      <p className="text-subtle text-xs">{t('timelineHint')}</p>
    </div>
  );
}
