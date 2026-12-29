'use client';

import { useTranslations } from 'next-intl';
import { EmptyState, Skeleton } from '@kineticui/ui';
import { FileTextIcon } from '@kineticui/icons';
import { usePersonDocuments } from '../hooks/use-documents';
import { DocumentsView } from './documents-view';

/** The Documents tab on HR's page for an employee. */
export function PersonDocuments({ employeeId, name }: { employeeId: string; name: string }) {
  const t = useTranslations('documents');
  const docs = usePersonDocuments(employeeId);
  if (docs.isPending) return <Skeleton className="h-96 rounded-2xl" />;
  if (docs.isError) {
    return (
      <EmptyState icon={<FileTextIcon />} title={t('errorTitle')} description={t('errorBody')} />
    );
  }
  return <DocumentsView data={docs.data} person={{ name }} />;
}

/** How many documents a person is missing, for the tab's badge. */
export function useMissingCount(employeeId: string): number | null {
  const docs = usePersonDocuments(employeeId);
  return docs.data ? docs.data.required.filter((r) => !r.since).length : null;
}
