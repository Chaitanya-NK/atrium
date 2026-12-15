import { useTranslations } from 'next-intl';
import { HelpCircleIcon } from '@kineticui/icons';
import { ProfileSectionCard } from './profile-section-card';

interface AskMeAboutCardProps {
  topics: string[];
  isMe: boolean;
}

/** Topics someone is happy to be asked about. Hidden on a colleague's profile when empty. */
export function AskMeAboutCard({ topics, isMe }: AskMeAboutCardProps) {
  const t = useTranslations('people.card');
  if (topics.length === 0 && !isMe) return null;

  return (
    <ProfileSectionCard title={t('askMeAbout')} icon={<HelpCircleIcon />}>
      {topics.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {topics.map((topic) => (
            <li
              key={topic}
              className="bg-accent-soft text-accent-soft-foreground rounded-full px-3 py-1 text-sm"
            >
              {topic}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted text-sm">{t('emptyMine.askMeAbout')}</p>
      )}
    </ProfileSectionCard>
  );
}
