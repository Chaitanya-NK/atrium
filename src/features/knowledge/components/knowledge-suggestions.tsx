'use client';

import { useTranslations } from 'next-intl';
import { SparklesIcon } from '@kineticui/icons';
import type { KbSpace } from '../constants/knowledge.constants';
import { useKbSuggestions } from '../hooks/use-knowledge';
import { SearchResults } from './search-results';

/** While someone writes a ticket: knowledge base entries that might answer it. */
export function KnowledgeSuggestions({ team, text }: { team: KbSpace; text: string }) {
  const t = useTranslations('knowledge.suggest');
  const hits = useKbSuggestions(team, text).data?.hits ?? [];
  if (hits.length === 0) return null;
  return (
    <section
      aria-live="polite"
      className="border-accent/40 bg-accent-soft/30 flex flex-col gap-2.5 rounded-2xl border p-4"
    >
      <h3 className="text-accent flex items-center gap-2 text-sm font-medium">
        <SparklesIcon size={15} aria-hidden /> {t('title')}
      </h3>
      <SearchResults hits={hits} newTab />
      <p className="text-subtle text-xs">{t('hint')}</p>
    </section>
  );
}
