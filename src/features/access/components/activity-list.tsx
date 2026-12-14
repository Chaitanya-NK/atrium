import { useFormatter, useTranslations } from 'next-intl';
import type { ActivityEntry } from '../schemas/access.schema';
import { RoleChips } from './role-chips';

export function ActivityList({ entries, now }: { entries: ActivityEntry[]; now: Date }) {
  const t = useTranslations('access');
  const format = useFormatter();

  if (entries.length === 0) return <p className="text-muted text-sm">{t('activity.empty')}</p>;

  return (
    <ul className="divide-border border-border bg-surface divide-y rounded-2xl border">
      {entries.map((e) => (
        <li key={e.id} className="flex flex-col gap-2 px-4 py-3">
          <p className="text-sm">
            {t.rich('activity.entry', {
              actor: e.actorName ?? t('activity.someone'),
              target: e.targetName ?? t('activity.someone'),
              b: (chunks) => <span className="font-semibold">{chunks}</span>,
            })}
            <span className="text-subtle ml-2 text-xs">
              {format.relativeTime(new Date(e.createdAt), now)}
            </span>
          </p>
          <div className="text-muted flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            {e.added.length > 0 ? (
              <span className="flex items-center gap-2">
                {t('activity.added')} <RoleChips roles={e.added} />
              </span>
            ) : null}
            {e.removed.length > 0 ? (
              <span className="decoration-danger/60 flex items-center gap-2 line-through">
                {t('activity.removed')} <RoleChips roles={e.removed} />
              </span>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
