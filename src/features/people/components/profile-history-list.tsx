'use client';

import { useFormatter, useNow, useTranslations } from 'next-intl';
import { Skeleton } from '@kineticui/ui';
import { ProfileHistoryAction } from '../enums/profile.enums';
import { useProfileHistory } from '../hooks/use-my-profile';
import type { HistoryEntry } from '../schemas/people.schema';
import { isProfileColumn, parseSkillChange } from '../utils/profile.utils';

const bold = (chunks: React.ReactNode) => <span className="font-semibold">{chunks}</span>;

/** Who changed what on a profile, newest first. Field names only, never values. */
export function ProfileHistoryList({ employeeId }: { employeeId: string }) {
  const t = useTranslations('people.history');
  const format = useFormatter();
  const now = useNow();
  const history = useProfileHistory(employeeId, true);

  const skillList = (entries: string[]) =>
    format.list(
      entries.map((entry) => {
        const { name, level } = parseSkillChange(entry);
        return `${name} (${level})`;
      }),
      { type: 'conjunction' },
    );

  /** One line per entry. No default case: a new action must get its own label. */
  const headline = (entry: HistoryEntry) => {
    const actor = entry.actorName ?? t('someone');
    switch (entry.action) {
      case ProfileHistoryAction.SkillsUpdated:
        return t.rich('skills', { actor, b: bold });
      case ProfileHistoryAction.PhotoUpdated:
        return t.rich('photoUpdated', { actor, b: bold });
      case ProfileHistoryAction.PhotoRemoved:
        return t.rich('photoRemoved', { actor, b: bold });
      case ProfileHistoryAction.ProfileUpdated:
        return t.rich('updated', {
          actor,
          section: entry.section ? t(`sections.${entry.section}`) : '',
          b: bold,
        });
    }
  };

  if (history.isPending) return <Skeleton className="h-32 rounded-xl" />;
  if (!history.data || history.data.length === 0) {
    return <p className="text-muted text-sm">{t('empty')}</p>;
  }

  return (
    <ol className="divide-border flex flex-col divide-y">
      {history.data.map((entry) => (
        <li key={entry.id} className="flex flex-col gap-1 py-3 text-sm first:pt-0 last:pb-0">
          <p>
            {headline(entry)}
            <span className="text-subtle ml-2 text-xs">
              {format.relativeTime(new Date(entry.createdAt), now)}
            </span>
          </p>
          {entry.fields.length > 0 ? (
            <p className="text-muted text-xs">
              {format.list(
                entry.fields.filter(isProfileColumn).map((field) => t(`fields.${field}`)),
                { type: 'conjunction' },
              )}
            </p>
          ) : null}
          {entry.added.length > 0 ? (
            <p className="text-muted text-xs">
              {t('added')}: {skillList(entry.added)}
            </p>
          ) : null}
          {entry.removed.length > 0 ? (
            <p className="text-muted text-xs">
              {t('removed')}: {skillList(entry.removed)}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
