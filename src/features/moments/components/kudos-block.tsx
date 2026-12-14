import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { HeartIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import type { Moment } from '../schemas/moment.schema';
import { MomentBody } from './moment-body';

interface KudosBlockProps {
  kudos: NonNullable<Moment['kudos']>;
  body: string;
  onTopic: (topic: string) => void;
}

export function KudosBlock({ kudos, body, onTopic }: KudosBlockProps) {
  const t = useTranslations('moments');
  return (
    <div className="border-accent bg-accent/10 flex items-center gap-3.5 rounded-xl border p-3.5">
      <span className="bg-accent text-accent-foreground flex size-11 shrink-0 items-center justify-center rounded-xl">
        <HeartIcon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-accent text-xs font-semibold tracking-wide uppercase">
          {t('kudosLabel', { value: kudos.value })}
        </p>
        <p className="mt-0.5 text-sm leading-relaxed">
          {t.rich('kudosTo', {
            name: kudos.to.name,
            person: (chunks) => (
              <Link href={ROUTES.person(kudos.to.id)} className="font-semibold hover:underline">
                {chunks}
              </Link>
            ),
          })}{' '}
          <MomentBody body={body} onTopic={onTopic} inline />
        </p>
      </div>
    </div>
  );
}
