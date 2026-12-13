import { Button } from '@kineticui/ui';
import { getTranslations } from 'next-intl/server';

export default async function HomePage() {
  const t = await getTranslations();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8">
      <h1 className="font-display text-5xl font-bold tracking-tight">{t('app.name')}</h1>
      <p className="text-muted">{t('app.tagline')}</p>
      <Button>{t('home.getStarted')}</Button>
    </main>
  );
}
