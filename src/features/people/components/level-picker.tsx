'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import type { Skill } from '../schemas/people.schema';

type SkillLevel = Skill['level'];
const LEVELS = [1, 2, 3, 4] as const satisfies readonly SkillLevel[];

interface LevelPickerProps {
  value: SkillLevel;
  onChange: (level: SkillLevel) => void;
  label: string;
}

/** Four bars, like a star rating: click the third bar for level 3. */
export function LevelPicker({ value, onChange, label }: LevelPickerProps) {
  const t = useTranslations('people.card');
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-0.5">
      {LEVELS.map((level) => (
        <button
          key={level}
          type="button"
          role="radio"
          aria-checked={value === level}
          aria-label={t(`skillLevels.${level}`)}
          title={t(`skillLevels.${level}`)}
          onClick={() => onChange(level)}
          className="group p-0.5"
        >
          <span
            className={cn(
              'block h-4 w-1.5 rounded-sm transition-colors',
              level <= value ? 'bg-accent' : 'bg-surface-raised group-hover:bg-accent/40',
            )}
          />
        </button>
      ))}
    </div>
  );
}
