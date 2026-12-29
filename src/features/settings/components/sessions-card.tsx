'use client';

import { useFormatter, useNow, useTranslations } from 'next-intl';
import { Badge, Button, toast } from '@kineticui/ui';
import { MonitorIcon, SmartphoneIcon } from '@kineticui/icons';
import { useSignOutSessions } from '../hooks/use-settings';
import type { SessionItem } from '../schemas/settings.schema';

/** Every browser you're signed in on, with a way to sign each one out. */
export function SessionsCard({ sessions }: { sessions: readonly SessionItem[] }) {
  const t = useTranslations('settings.sessions');
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const signOut = useSignOutSessions();
  const others = sessions.filter((s) => !s.current).length;

  const run = async (key: string | null) => {
    const result = await signOut.mutateAsync({ key });
    if (result.ok) toast.success(key ? t('signedOutOne') : t('signedOutAll'));
    else toast.error(t('failed'));
  };

  return (
    <section className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-5">
      <div className="flex items-center gap-3 pb-2">
        <h2 className="font-display flex-1 text-lg font-semibold">{t('title')}</h2>
        {others > 0 ? (
          <Button
            variant="outline"
            size="sm"
            disabled={signOut.isPending}
            onClick={() => run(null)}
          >
            {t('signOutOthers')}
          </Button>
        ) : null}
      </div>
      <ul>
        {sessions.map((s) => (
          <li
            key={s.key}
            className="border-border/60 flex items-center gap-3 border-t py-3 text-sm"
          >
            <span className="text-muted">
              {s.phone ? <SmartphoneIcon size={18} /> : <MonitorIcon size={18} />}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span>{s.device ?? t('unknownDevice')}</span>
              <span className="text-subtle text-xs">
                {[
                  s.ip,
                  s.current ? t('activeNow') : format.relativeTime(new Date(s.lastSeenAt), now),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            {s.current ? (
              <Badge variant="success" size="sm">
                {t('thisDevice')}
              </Badge>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="text-danger"
                disabled={signOut.isPending}
                onClick={() => run(s.key)}
              >
                {t('signOut')}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
