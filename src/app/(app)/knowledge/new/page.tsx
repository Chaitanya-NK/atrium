import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import {
  KB_KINDS,
  KB_SPACES,
  EntryFormScreen,
  type KbKind,
  type KbSpace,
} from '@/features/knowledge';

interface NewPageProps {
  searchParams: Promise<{ space?: string; kind?: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('knowledge.form');
  return { title: t('newPageTitle') };
}

async function NewEntry({ searchParams }: NewPageProps) {
  const { space, kind } = await searchParams;
  const s: KbSpace = (KB_SPACES as readonly string[]).includes(space ?? '')
    ? (space as KbSpace)
    : 'it';
  const k: KbKind = (KB_KINDS as readonly string[]).includes(kind ?? '')
    ? (kind as KbKind)
    : 'article';
  return <EntryFormScreen id={null} space={s} kind={k} />;
}

export default function NewEntryPage(props: NewPageProps) {
  return (
    <Suspense fallback={null}>
      <NewEntry {...props} />
    </Suspense>
  );
}
