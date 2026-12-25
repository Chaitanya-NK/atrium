'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@kineticui/ui';
import { PrinterIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';
import { AssetStatus } from '../enums/assets.enums';
import { usePersonAssets } from '../hooks/use-assets';
import { AssetStatusBadge } from './asset-badges';

interface PersonAssetsCardProps {
  employeeId: string;
  name: string;
  /** Leaving or left: anything still with them is called out. */
  leaving: boolean;
}

/** On HR's page about someone: what they have from IT, and a warning when they're leaving. */
export function PersonAssetsCard({ employeeId, name, leaving }: PersonAssetsCardProps) {
  const t = useTranslations('assets.person');
  const list = usePersonAssets(employeeId);
  if (list.isPending) return <Skeleton className="h-32 rounded-2xl" />;
  if (list.isError) return null;
  const assets = list.data.assets;
  const warn = leaving && assets.length > 0;

  return (
    <section
      aria-labelledby="person-assets"
      className={`flex flex-col gap-3 rounded-2xl border p-5 ${warn ? 'border-warning/40 bg-warning-soft' : 'border-border bg-surface'}`}
    >
      <h2 id="person-assets" className="text-sm font-semibold">
        {t('title')}
      </h2>
      {warn ? (
        <p className="text-warning text-sm font-medium">
          {t('stillOut', { count: assets.length, name: firstName(name) })}
        </p>
      ) : null}
      {assets.length === 0 ? (
        <p className="text-muted text-sm">{leaving ? t('allBack') : t('none')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {assets.map((a) => (
            <li key={a.id} className="flex items-center gap-2 text-sm">
              <Link
                href={ROUTES.asset(a.id)}
                className="text-accent w-14 font-mono text-xs hover:underline"
              >
                {a.tag}
              </Link>
              <span className="min-w-0 flex-1 truncate">{a.name}</span>
              {a.status !== AssetStatus.InUse ? <AssetStatusBadge status={a.status} /> : null}
            </li>
          ))}
        </ul>
      )}
      {warn ? (
        <div className="flex flex-wrap gap-3 text-sm">
          <Link href={`${ROUTES.assets}?tab=leaving`} className="text-accent hover:underline">
            {t('openLeaving')}
          </Link>
          <Link
            href={ROUTES.assetHandover(employeeId)}
            target="_blank"
            className="text-muted hover:text-foreground flex items-center gap-1"
          >
            <PrinterIcon size={13} aria-hidden /> {t('print')}
          </Link>
        </div>
      ) : null}
    </section>
  );
}
