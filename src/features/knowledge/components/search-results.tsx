'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { FileTextIcon, HelpCircleIcon, PaperclipIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import type { SearchHit } from '../schemas/knowledge.schema';
import { Snippet } from './snippet';

const ICON = { article: FileTextIcon, faq: HelpCircleIcon, file: PaperclipIcon } as const;

/** Search results: title, space and kind, and the words around the match. */
export function SearchResults({
  hits,
  newTab = false,
}: {
  hits: readonly SearchHit[];
  /** For suggestions inside a form: opening one mustn't lose what's typed. */
  newTab?: boolean;
}) {
  const t = useTranslations('knowledge');
  return (
    <ul className="flex flex-col gap-2">
      {hits.map((h) => {
        const Icon = ICON[h.kind];
        return (
          <li key={h.id}>
            <Link
              href={ROUTES.knowledgeEntry(h.id)}
              target={newTab ? '_blank' : undefined}
              rel={newTab ? 'noopener noreferrer' : undefined}
              className="border-border bg-surface hover:border-border-strong flex gap-3 rounded-xl border p-3.5 transition-colors"
            >
              <Icon size={16} className="text-subtle mt-0.5 shrink-0" aria-hidden />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-sm font-medium">{h.title}</span>
                <span className="text-subtle text-xs">
                  {t(`spaces.${h.space}.name`)} · {t(`kinds.${h.kind}`)}
                </span>
                {h.snippet ? (
                  <Snippet text={h.snippet} className="text-muted line-clamp-2 text-sm" />
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
