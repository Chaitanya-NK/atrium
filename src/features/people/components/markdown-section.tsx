import type { ReactNode } from 'react';
import { Markdown } from '@kineticui/ui';
import { ProfileSectionCard } from './profile-section-card';

interface MarkdownSectionProps {
  title: string;
  markdown: string | null;
  emptyText: string;
  action?: ReactNode;
}

export function MarkdownSection({ title, markdown, emptyText, action }: MarkdownSectionProps) {
  return (
    <ProfileSectionCard title={title} action={action}>
      {markdown ? (
        <Markdown className="text-sm">{markdown}</Markdown>
      ) : (
        <p className="text-muted text-sm">{emptyText}</p>
      )}
    </ProfileSectionCard>
  );
}
