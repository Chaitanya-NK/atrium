'use client';

import { useTranslations } from 'next-intl';
import { Skeleton, Switch, toast } from '@kineticui/ui';
import { CheckIcon } from '@kineticui/icons';
import { useNotificationPrefs, useSavePref } from '../hooks/use-notifications';
import { KindIcon } from './kind-icon';

/** Every kind always shows in the bell; each person picks which are also emailed. */
export function NotificationPrefs() {
  const t = useTranslations('notifications');
  const prefs = useNotificationPrefs();
  const save = useSavePref();

  if (prefs.isPending) return <Skeleton className="h-[520px] rounded-2xl" />;

  return (
    <div className="border-border bg-surface overflow-hidden rounded-2xl border">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-subtle border-border border-b font-mono text-[10px] tracking-[0.1em] uppercase">
            <th className="px-5 py-3 text-left font-medium">{t('prefs.what')}</th>
            <th className="w-28 px-3 py-3 text-center font-medium">{t('prefs.bell')}</th>
            <th className="w-28 px-5 py-3 text-center font-medium">{t('prefs.email')}</th>
          </tr>
        </thead>
        <tbody>
          {(prefs.data?.prefs ?? []).map((pref) => (
            <tr key={pref.kind} className="border-border/60 border-b last:border-0">
              <td className="px-5 py-3">
                <div className="flex items-center gap-3">
                  <KindIcon kind={pref.kind} />
                  <div className="flex flex-col">
                    <span className="font-medium">{t(`kinds.${pref.kind}`)}</span>
                    <span className="text-muted text-xs">{t(`prefs.about.${pref.kind}`)}</span>
                  </div>
                </div>
              </td>
              <td className="px-3 py-3 text-center">
                <CheckIcon size={16} className="text-success inline" aria-label={t('prefs.on')} />
              </td>
              <td className="px-5 py-3 text-center">
                {pref.locked ? (
                  <span className="text-subtle text-xs">{t('prefs.always')}</span>
                ) : (
                  <Switch
                    aria-label={t('prefs.emailFor', { kind: t(`kinds.${pref.kind}`) })}
                    checked={pref.email}
                    disabled={save.isPending}
                    onCheckedChange={async (email) => {
                      const result = await save.mutateAsync({ kind: pref.kind, email });
                      if (result.ok)
                        toast.success(email ? t('prefs.emailOn') : t('prefs.emailOff'));
                      else toast.error(t('prefs.failed'));
                    }}
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
