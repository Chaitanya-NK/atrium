import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import type { TrendingTopic } from '../schemas/moment.schema';
import { RailCard } from './rail-card';

interface TrendingCardProps {
  trending: TrendingTopic[];
  activeTopic: string | null;
  onTopic: (topic: string | null) => void;
}

export function TrendingCard({ trending, activeTopic, onTopic }: TrendingCardProps) {
  const t = useTranslations('moments.rail');
  return (
    <RailCard title={t('trending')}>
      {trending.length === 0 ? (
        <p className="text-muted text-sm">{t('noTrending')}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {trending.map(({ topic }) => (
            <li key={topic}>
              <button
                type="button"
                aria-pressed={topic === activeTopic}
                onClick={() => onTopic(topic === activeTopic ? null : topic)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs transition-colors',
                  topic === activeTopic
                    ? 'bg-accent text-accent-foreground'
                    : 'bg-accent/15 text-accent hover:bg-accent/25',
                )}
              >
                #{topic}
              </button>
            </li>
          ))}
        </ul>
      )}
    </RailCard>
  );
}
