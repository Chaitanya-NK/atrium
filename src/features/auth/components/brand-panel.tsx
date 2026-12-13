import { useTranslations } from 'next-intl';
import { AtriumMark } from '@/shared/components/layout/atrium-mark';

export function BrandPanel() {
  const t = useTranslations();
  return (
    <aside className="border-border bg-surface relative hidden flex-col justify-between overflow-hidden border-r p-10 lg:flex">
      <div className="flex items-center gap-3">
        <AtriumMark />
        <span className="font-display text-lg font-semibold">{t('app.name')}</span>
      </div>
      <div className="flex max-w-md flex-col gap-3">
        <h2 className="font-display text-4xl font-semibold tracking-tight">{t('app.tagline')}</h2>
        <p className="text-muted">{t('login.brandLine')}</p>
      </div>
    </aside>
  );
}
