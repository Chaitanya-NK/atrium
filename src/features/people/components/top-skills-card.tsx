import { useTranslations } from 'next-intl';
import { ChartIcon } from '@kineticui/icons';
import { TOP_SKILLS_SHOWN } from '../constants/people.constants';
import type { Skill } from '../schemas/people.schema';
import { ProfileSectionCard } from './profile-section-card';
import { LevelBars } from './skills-card';

interface TopSkillsCardProps {
  /** Already strongest first (that's how the database sends them). */
  skills: Skill[];
  emptyText: string;
  onShowAll: () => void;
}

/** The strongest few skills as tiles; the full list lives on the Skills tab. */
export function TopSkillsCard({ skills, emptyText, onShowAll }: TopSkillsCardProps) {
  const t = useTranslations('people.card');
  const top = skills.slice(0, TOP_SKILLS_SHOWN);

  return (
    <ProfileSectionCard
      title={t('topSkills')}
      icon={<ChartIcon />}
      action={
        skills.length > 0 ? (
          <button type="button" onClick={onShowAll} className="text-accent text-xs hover:underline">
            {t('allSkills', { count: skills.length })}
          </button>
        ) : null
      }
    >
      {top.length > 0 ? (
        <ul className="grid gap-2.5 sm:grid-cols-3">
          {top.map((skill) => (
            <li
              key={skill.name}
              className="border-border bg-background flex flex-col gap-2 rounded-xl border p-3"
            >
              <span className="truncate text-sm">{skill.name}</span>
              <LevelBars level={skill.level} />
              <span className="text-subtle text-[11px]">{t(`skillLevels.${skill.level}`)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted text-sm">{emptyText}</p>
      )}
    </ProfileSectionCard>
  );
}
