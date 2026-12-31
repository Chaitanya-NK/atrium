'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRightIcon, FileTextIcon, HelpCircleIcon, PaperclipIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import type { KbKind } from '../constants/knowledge.constants';

const ICON = { article: FileTextIcon, faq: HelpCircleIcon, file: PaperclipIcon } as const;

/** One entry in a list: its kind's icon, title and a line about it. */
export function EntryRow({
  id,
  kind,
  title,
  meta,
}: {
  id: string;
  kind: KbKind;
  title: string;
  meta: string;
}) {
  const t = useTranslations('knowledge');
  const Icon = ICON[kind];
  return (
    <Link
      href={ROUTES.knowledgeEntry(id)}
      className="border-border hover:bg-surface-raised/50 flex items-center gap-3 border-t px-1 py-3 transition-colors first:border-t-0"
    >
      <Icon size={16} className="text-subtle shrink-0" aria-label={t(`kinds.${kind}`)} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">{title}</span>
        <span className="text-subtle truncate text-xs">{meta}</span>
      </span>
      <ArrowRightIcon size={14} className="text-subtle shrink-0" aria-hidden />
    </Link>
  );
}
