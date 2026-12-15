'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Markdown, MarkdownEditor } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { MARKDOWN_LIMITS } from '../constants/people.constants';
import { useSectionSaver } from '../hooks/use-my-profile';
import { markdownSectionInput, type MarkdownSectionKey } from '../utils/profile.utils';
import { EditButton } from './edit-button';
import { ProfileSectionCard } from './profile-section-card';

const EDITOR_HEIGHT = 260;

interface MarkdownSectionProps {
  title: string;
  icon?: ReactNode;
  markdown: string | null;
  emptyText: string;
  /** Present only on your own profile. */
  editor?: { employeeId: string; section: MarkdownSectionKey };
}

export function MarkdownSection({
  title,
  icon,
  markdown,
  emptyText,
  editor,
}: MarkdownSectionProps) {
  const t = useTranslations('people.edit');
  const [editing, setEditing] = useState(false);

  return (
    <ProfileSectionCard
      title={title}
      icon={icon}
      action={
        editor && !editing ? (
          <EditButton
            label={t('editSection', { section: title })}
            onClick={() => setEditing(true)}
          />
        ) : null
      }
    >
      {editing && editor ? (
        <MarkdownSectionEditor
          employeeId={editor.employeeId}
          section={editor.section}
          initial={markdown ?? ''}
          placeholder={emptyText}
          onDone={() => setEditing(false)}
        />
      ) : markdown ? (
        <Markdown className="text-sm">{markdown}</Markdown>
      ) : (
        <p className="text-muted text-sm">{emptyText}</p>
      )}
    </ProfileSectionCard>
  );
}

interface MarkdownSectionEditorProps {
  employeeId: string;
  section: MarkdownSectionKey;
  initial: string;
  placeholder: string;
  onDone: () => void;
}

function MarkdownSectionEditor({
  employeeId,
  section,
  initial,
  placeholder,
  onDone,
}: MarkdownSectionEditorProps) {
  const t = useTranslations('people.edit');
  const saver = useSectionSaver(employeeId);
  const [value, setValue] = useState(initial);
  const max = MARKDOWN_LIMITS[section];
  const tooLong = value.length > max;
  const unchanged = value.trim() === initial.trim();

  return (
    <div className="flex flex-col gap-2">
      <MarkdownEditor
        value={value}
        onValueChange={setValue}
        layout="tabs"
        height={EDITOR_HEIGHT}
        placeholder={placeholder}
      />
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-subtle text-xs">{t('markdownHint')}</span>
        <span className={cn('ml-auto font-mono text-xs', tooLong ? 'text-danger' : 'text-subtle')}>
          {value.length} / {max}
        </span>
        <Button variant="ghost" size="sm" onClick={onDone}>
          {t('cancel')}
        </Button>
        <Button
          size="sm"
          disabled={tooLong || unchanged}
          loading={saver.isPending}
          onClick={() => saver.save(markdownSectionInput(section, value), onDone)}
        >
          {t('save')}
        </Button>
      </div>
      {saver.error ? <p className="text-danger text-sm">{t(`errors.${saver.error}`)}</p> : null}
    </div>
  );
}
