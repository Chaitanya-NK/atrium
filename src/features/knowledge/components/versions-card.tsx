'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button, ConfirmDialog, Skeleton, toast } from '@kineticui/ui';
import { HistoryIcon } from '@kineticui/icons';
import { useRestoreVersion, useVersions } from '../hooks/use-knowledge';

/** Published versions, newest first, each one restorable: for the space's editors. */
export function VersionsCard({ id, current }: { id: string; current: number }) {
  const t = useTranslations('knowledge.entry');
  const format = useFormatter();
  const versions = useVersions(id, true);
  const restore = useRestoreVersion();
  const list = versions.data?.versions ?? [];

  const back = async (version: number) => {
    const result = await restore.mutateAsync({ id, version });
    if (!result.ok) {
      toast.error(t('restoreFailed'));
      return;
    }
    toast.success(t('restored', { version }));
  };

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4">
      <h2 className="text-subtle flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase">
        <HistoryIcon size={13} aria-hidden /> {t('history')}
      </h2>
      {versions.isPending ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : list.length === 0 ? (
        <p className="text-subtle text-sm">{t('noVersions')}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {list.map((v) => (
            <li key={v.version} className="flex items-start gap-2.5 text-sm">
              <span className="text-subtle w-7 shrink-0 font-mono text-xs leading-5">
                v{v.version}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span>
                  {v.byName}{' '}
                  <span className="text-subtle">
                    · {format.dateTime(new Date(v.publishedAt), { day: 'numeric', month: 'short' })}
                  </span>
                </span>
                {v.note ? <span className="text-muted">{v.note}</span> : null}
              </span>
              {v.version !== current ? (
                <ConfirmDialog
                  trigger={
                    <Button size="sm" variant="ghost">
                      {t('restore')}
                    </Button>
                  }
                  title={t('restoreTitle', { version: v.version })}
                  description={t('restoreBody')}
                  confirmLabel={t('restore')}
                  onConfirm={() => back(v.version)}
                />
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
