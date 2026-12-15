'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import type { Skill } from '../schemas/people.schema';
import { groupSkillsByLevel } from '../utils/profile.utils';
import { ProfileSectionCard } from './profile-section-card';
import { EditButton } from './edit-button';
import { SkillsEditor } from './skills-editor';

const MAX_LEVEL = 4;

export function LevelBars({ level }: { level: number }) {
  return (
    <span className="flex gap-0.5" aria-hidden>
      {Array.from({ length: MAX_LEVEL }, (_, i) => (
        <span
          key={i}
          className={cn('h-4 w-1.5 rounded-sm', i < level ? 'bg-accent' : 'bg-surface-raised')}
        />
      ))}
    </span>
  );
}

interface SkillsCardProps {
  skills: Skill[];
  emptyText: string;
  /** Present only on your own profile. */
  editor?: { employeeId: string };
}

export function SkillsCard({ skills, emptyText, editor }: SkillsCardProps) {
  const t = useTranslations('people.card');
  const te = useTranslations('people.edit');
  const [editing, setEditing] = useState(false);
  const groups = groupSkillsByLevel(skills);

  return (
    <ProfileSectionCard
      title={t('sections.skills')}
      action={
        editor && !editing ? (
          <EditButton
            label={te('editSection', { section: t('sections.skills') })}
            onClick={() => setEditing(true)}
          />
        ) : null
      }
    >
      {editing && editor ? (
        <SkillsEditor
          employeeId={editor.employeeId}
          initial={skills}
          onDone={() => setEditing(false)}
        />
      ) : groups.length === 0 ? (
        <p className="text-muted text-sm">{emptyText}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map(({ level, skills: inLevel }) => (
            <li key={level} className="flex items-start gap-3">
              <span
                className="flex w-24 shrink-0 items-center gap-2 pt-1"
                title={t(`skillLevels.${level}`)}
              >
                <LevelBars level={level} />
                <span className="text-subtle text-[11px]">{t(`skillLevels.${level}`)}</span>
              </span>
              <ul className="flex flex-wrap gap-1.5">
                {inLevel.map((skill) => (
                  <li
                    key={skill.name}
                    className="border-border rounded-lg border px-2.5 py-1 text-xs"
                  >
                    {skill.name}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </ProfileSectionCard>
  );
}
