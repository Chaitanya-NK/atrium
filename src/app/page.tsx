import { Button } from '@kineticui/ui';
import { SITE } from '@/config/site.config';

export default function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8">
      <h1 className="font-display text-5xl font-bold tracking-tight">{SITE.name}</h1>
      <p className="text-muted">{SITE.tagline}</p>
      <Button>Get started</Button>
    </main>
  );
}
