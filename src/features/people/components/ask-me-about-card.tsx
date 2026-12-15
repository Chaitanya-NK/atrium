'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Input } from '@kineticui/ui';
import { HelpCircleIcon, PlusIcon, XIcon } from '@kineticui/icons';
import { PROFILE_LIMITS } from '../constants/people.constants';
import { useSetMyAskMeAbout } from '../hooks/use-my-profile';
import { toSaveError, type SaveError } from '../utils/profile.utils';
import { EditButton } from './edit-button';
import { ProfileSectionCard } from './profile-section-card';

interface AskMeAboutCardProps {
  employeeId: string;
  topics: string[];
  isMe: boolean;
}

/** Topics someone is happy to be asked about. Hidden on a colleague's profile when empty. */
export function AskMeAboutCard({ employeeId, topics, isMe }: AskMeAboutCardProps) {
  const t = useTranslations('people.card');
  const te = useTranslations('people.edit');
  const [editing, setEditing] = useState(false);
  if (topics.length === 0 && !isMe) return null;

  return (
    <ProfileSectionCard
      title={t('askMeAbout')}
      icon={<HelpCircleIcon />}
      action={
        isMe && !editing ? (
          <EditButton
            label={te('editSection', { section: t('askMeAbout') })}
            onClick={() => setEditing(true)}
          />
        ) : null
      }
    >
      {editing ? (
        <AskMeAboutEditor
          employeeId={employeeId}
          initial={topics}
          onDone={() => setEditing(false)}
        />
      ) : topics.length > 0 ? (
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

interface AskMeAboutEditorProps {
  employeeId: string;
  initial: string[];
  onDone: () => void;
}

function AskMeAboutEditor({ employeeId, initial, onDone }: AskMeAboutEditorProps) {
  const t = useTranslations('people.edit');
  const save = useSetMyAskMeAbout(employeeId);
  const [topics, setTopics] = useState(initial);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<SaveError | null>(null);
  const full = topics.length >= PROFILE_LIMITS.askMeAbout;

  /** Same rules as the database: trimmed, no blanks, no case-insensitive repeats. */
  function add() {
    const topic = draft.trim();
    if (topic === '') return;
    if (topics.some((existing) => existing.toLowerCase() === topic.toLowerCase())) {
      setError('duplicate_topic');
      return;
    }
    setTopics((list) => [...list, topic]);
    setDraft('');
    setError(null);
  }

  function submit() {
    setError(null);
    save.mutate(
      { topics },
      {
        onSuccess: (result) => (result.ok ? onDone() : setError(toSaveError(result.code))),
        onError: () => setError('generic'),
      },
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {topics.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {topics.map((topic) => (
            <li
              key={topic}
              className="bg-accent-soft text-accent-soft-foreground flex items-center gap-1 rounded-full py-1 pr-1 pl-3 text-sm"
            >
              {topic}
              <button
                type="button"
                aria-label={t('askMeAbout.remove', { topic })}
                onClick={() => setTopics((list) => list.filter((x) => x !== topic))}
                className="hover:bg-background/40 rounded-full p-0.5"
              >
                <XIcon size={13} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={t('askMeAbout.placeholder')}
          aria-label={t('askMeAbout.label')}
          maxLength={PROFILE_LIMITS.askMeAboutTopic}
          disabled={full}
          className="flex-1"
        />
        <Button
          variant="outline"
          onClick={add}
          disabled={full || draft.trim() === ''}
          aria-label={t('askMeAbout.label')}
        >
          <PlusIcon size={15} />
        </Button>
      </div>
      <p className="text-subtle text-xs">
        {t('askMeAbout.hint', {
          max: PROFILE_LIMITS.askMeAbout,
          length: PROFILE_LIMITS.askMeAboutTopic,
        })}
      </p>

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
