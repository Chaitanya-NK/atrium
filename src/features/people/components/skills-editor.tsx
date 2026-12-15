'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Input } from '@kineticui/ui';
import { PlusIcon, SearchIcon, XIcon } from '@kineticui/icons';
import { SEARCH_DEBOUNCE_MS } from '@/shared/constants/app.constants';
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value';
import {
  DEFAULT_SKILL_LEVEL,
  PROFILE_LIMITS,
  SKILL_SUGGESTIONS_SHOWN,
} from '../constants/people.constants';
import { useSetMySkills, useSkillSearch } from '../hooks/use-my-profile';
import type { Skill } from '../schemas/people.schema';
import { toSaveError, type SaveError } from '../utils/profile.utils';
import { LevelPicker } from './level-picker';

interface SkillsEditorProps {
  employeeId: string;
  initial: Skill[];
  onDone: () => void;
}

export function SkillsEditor({ employeeId, initial, onDone }: SkillsEditorProps) {
  const t = useTranslations('people.edit');
  const [skills, setSkills] = useState<Skill[]>(initial);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<SaveError | null>(null);
  const debounced = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);
  const search = useSkillSearch(debounced);
  const save = useSetMySkills(employeeId);

  const has = (name: string) => skills.some((s) => s.name.toLowerCase() === name.toLowerCase());
  const full = skills.length >= PROFILE_LIMITS.skills;
  const typed = query.trim();
  const suggestions = (search.data ?? [])
    .filter((o) => !has(o.name))
    .slice(0, SKILL_SUGGESTIONS_SHOWN);
  const canCreate =
    typed.length > 0 &&
    typed.length <= PROFILE_LIMITS.skillName &&
    !has(typed) &&
    !(search.data ?? []).some((o) => o.name.toLowerCase() === typed.toLowerCase());

  function add(name: string) {
    if (has(name) || full) return;
    setSkills((list) => [...list, { name, level: DEFAULT_SKILL_LEVEL }]);
    setQuery('');
  }

  function submit() {
    setError(null);
    save.mutate(
      { skills },
      {
        onSuccess: (result) => (result.ok ? onDone() : setError(toSaveError(result.code))),
        onError: () => setError('generic'),
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {skills.length === 0 ? (
        <p className="text-muted text-sm">{t('skills.none')}</p>
      ) : (
        <ul className="divide-border border-border flex flex-col divide-y rounded-xl border">
          {skills.map((skill) => (
            <li key={skill.name} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-sm">{skill.name}</span>
              <LevelPicker
                label={t('skills.level', { name: skill.name })}
                value={skill.level}
                onChange={(level) =>
                  setSkills((list) =>
                    list.map((s) => (s.name === skill.name ? { ...s, level } : s)),
                  )
                }
              />
              <button
                type="button"
                aria-label={t('skills.remove', { name: skill.name })}
                onClick={() => setSkills((list) => list.filter((s) => s.name !== skill.name))}
                className="text-subtle hover:bg-surface-raised hover:text-danger rounded-md p-1"
              >
                <XIcon size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2">
        <Input
          leading={<SearchIcon />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const exact = suggestions.find((o) => o.name.toLowerCase() === typed.toLowerCase());
              if (exact) add(exact.name);
              else if (canCreate) add(typed);
            }
          }}
          placeholder={t('skills.searchPlaceholder')}
          aria-label={t('skills.searchPlaceholder')}
          maxLength={PROFILE_LIMITS.skillName}
          disabled={full}
        />
        {full ? (
          <p className="text-muted text-xs">{t('skills.limit', { max: PROFILE_LIMITS.skills })}</p>
        ) : null}

        {!full && (suggestions.length > 0 || canCreate) ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-subtle text-[11px]">{t('skills.suggestions')}</span>
            <ul className="flex flex-wrap gap-1.5">
              {canCreate ? (
                <li>
                  <button
                    type="button"
                    onClick={() => add(typed)}
                    className="border-accent/60 text-accent hover:bg-accent/10 flex items-center gap-1 rounded-lg border border-dashed px-2.5 py-1 text-xs"
                  >
                    <PlusIcon size={12} /> {t('skills.create', { name: typed })}
                  </button>
                </li>
              ) : null}
              {suggestions.map((option) => (
                <li key={option.name}>
                  <button
                    type="button"
                    onClick={() => add(option.name)}
                    className="border-border hover:border-accent/50 flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
                  >
                    {option.name}
                    <span className="text-subtle">
                      {t('skills.holders', { count: option.holders })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-2">
        {error ? <p className="text-danger mr-auto text-sm">{t(`errors.${error}`)}</p> : null}
        <Button variant="ghost" size="sm" onClick={onDone}>
          {t('cancel')}
        </Button>
        <Button size="sm" onClick={submit} loading={save.isPending}>
          {t('save')}
        </Button>
      </div>
    </div>
  );
}
