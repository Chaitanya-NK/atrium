'use client';

import { useTranslations } from 'next-intl';
import { EmptyState, Skeleton } from '@kineticui/ui';
import { FileTextIcon } from '@kineticui/icons';
import { DocumentsView } from '../components/documents-view';
import { useMyDocuments } from '../hooks/use-documents';

/** Your own documents: ID, contract, letters and tax forms. */
export function MyDocumentsScreen() {
  const t = useTranslations('documents');
  const docs = useMyDocuments();
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle')}</p>
      </header>
      {docs.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : docs.isError ? (
        <EmptyState icon={<FileTextIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : (
        <DocumentsView data={docs.data} person={null} />
      )}
    </div>
  );
}
