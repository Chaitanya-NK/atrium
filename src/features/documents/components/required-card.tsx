'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button, toast } from '@kineticui/ui';
import { AlertCircleIcon, CheckCircleIcon } from '@kineticui/icons';
import { useRemindMissing } from '../hooks/use-documents';
import type { RequiredItem } from '../schemas/documents.schema';

interface RequiredCardProps {
  employeeId: string;
  required: readonly RequiredItem[];
  /** HR sees "Remind" and "Change list"; the person sees an Upload button on what's missing. */
  asHr: boolean;
  firstName: string;
  onUpload: (item: RequiredItem) => void;
  onChangeList: () => void;
}

/** The documents everyone needs, ticked off for this person. */
export function RequiredCard({
  employeeId,
  required,
  asHr,
  firstName,
  onUpload,
  onChangeList,
}: RequiredCardProps) {
  const t = useTranslations('documents.required');
  const format = useFormatter();
  const remind = useRemindMissing();
  const have = required.filter((r) => r.since).length;
  const missing = required.length - have;

  async function sendReminder() {
    const result = await remind.mutateAsync({ employeeId });
    if (result.ok) toast.success(t('reminded', { name: firstName }));
    else toast.error(t(`errors.${result.code}`, { name: firstName }));
  }

  return (
    <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-medium">{asHr ? t('titleHr') : t('title')}</h2>
        {asHr ? (
          <Button size="sm" variant="ghost" onClick={onChangeList}>
            {t('changeList')}
          </Button>
        ) : null}
      </div>
      {required.length === 0 ? (
        <p className="text-subtle text-sm">{t('none')}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {required.map((item) => (
            <li key={item.id} className="flex items-center gap-2.5 text-sm">
              {item.since ? (
                <CheckCircleIcon size={18} className="text-success shrink-0" aria-hidden />
              ) : (
                <AlertCircleIcon size={18} className="text-warning shrink-0" aria-hidden />
              )}
              <span className="flex-1">{item.title}</span>
              {item.since ? (
                <span className="text-subtle text-xs">
                  {format.dateTime(new Date(item.since), { month: 'short', year: 'numeric' })}
                </span>
              ) : asHr ? (
                <span className="text-warning text-xs">{t('missing')}</span>
              ) : (
                <Button size="sm" variant="outline" onClick={() => onUpload(item)}>
                  {t('upload')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {required.length > 0 ? (
        <p className="text-subtle text-xs">{t('count', { have, total: required.length })}</p>
      ) : null}
      {asHr && missing > 0 ? (
        <Button size="sm" variant="outline" loading={remind.isPending} onClick={sendReminder}>
          {t('remind', { name: firstName })}
        </Button>
      ) : null}
    </section>
  );
}
