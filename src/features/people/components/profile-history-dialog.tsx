'use client';

import { Dialog } from 'radix-ui';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { Skeleton } from '@kineticui/ui';
import { XIcon } from '@kineticui/icons';
import { ProfileHistoryAction } from '../enums/profile.enums';
import { useProfileHistory } from '../hooks/use-my-profile';
import { isProfileColumn, parseSkillChange } from '../utils/profile.utils';

interface ProfileHistoryDialogProps {
  employeeId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileHistoryDialog({
  employeeId,
  open,
  onOpenChange,
}: ProfileHistoryDialogProps) {
  const t = useTranslations('people.history');
  const format = useFormatter();
  const now = useNow();
  const history = useProfileHistory(employeeId, open);

  const skillList = (entries: string[]) =>
    format.list(
      entries.map((entry) => {
        const { name, level } = parseSkillChange(entry);
        return `${name} (${level})`;
      }),
      { type: 'conjunction' },
    );

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="border-border bg-surface fixed top-1/2 left-1/2 z-50 flex max-h-[80vh] w-[min(92vw,520px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border p-5 outline-none"
        >
          <div className="flex items-center">
            <Dialog.Title className="text-[15px] font-semibold">{t('title')}</Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="text-subtle hover:bg-surface-raised ml-auto rounded-lg p-1.5"
            >
              <XIcon size={16} />
            </Dialog.Close>
          </div>

          <div className="overflow-y-auto">
            {history.isPending ? (
              <Skeleton className="h-32 rounded-xl" />
            ) : !history.data || history.data.length === 0 ? (
              <p className="text-muted text-sm">{t('empty')}</p>
            ) : (
              <ol className="divide-border flex flex-col divide-y">
                {history.data.map((entry) => {
                  const actor = entry.actorName ?? t('someone');
                  const bold = (chunks: React.ReactNode) => (
                    <span className="font-semibold">{chunks}</span>
                  );
                  return (
                    <li key={entry.id} className="flex flex-col gap-1 py-3 text-sm">
                      <p>
                        {entry.action === ProfileHistoryAction.SkillsUpdated
                          ? t.rich('skills', { actor, b: bold })
                          : t.rich('updated', {
                              actor,
                              section: entry.section ? t(`sections.${entry.section}`) : '',
                              b: bold,
                            })}
                        <span className="text-subtle ml-2 text-xs">
                          {format.relativeTime(new Date(entry.createdAt), now)}
                        </span>
                      </p>
                      {entry.fields.length > 0 ? (
                        <p className="text-muted text-xs">
                          {format.list(
                            entry.fields
                              .filter(isProfileColumn)
                              .map((field) => t(`fields.${field}`)),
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
                  );
                })}
              </ol>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
