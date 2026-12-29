'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Badge, Button, ConfirmDialog, toast } from '@kineticui/ui';
import { PencilIcon, TrashIcon } from '@kineticui/icons';
import { CATEGORIES, DOCUMENTS_ENDPOINTS } from '../constants/documents.constants';
import { DocumentCategory, DocumentSource } from '../enums/documents.enums';
import { useRemoveDocument } from '../hooks/use-documents';
import type { EmployeeDocument } from '../schemas/documents.schema';

const extension = (name: string) => (name.split('.').pop() ?? '').slice(0, 4).toUpperCase();

/** A person's documents, one card per category. */
export function DocumentList({
  documents,
  onEdit,
}: {
  documents: readonly EmployeeDocument[];
  onEdit: (doc: EmployeeDocument) => void;
}) {
  const t = useTranslations('documents.list');
  const tc = useTranslations('documents.categories');
  const format = useFormatter();
  const remove = useRemoveDocument();

  async function confirmRemove(doc: EmployeeDocument) {
    const result = await remove.mutateAsync({ documentId: doc.id });
    if (result.ok) toast.success(t('removed', { title: doc.title }));
    else toast.error(t(`errors.${result.code}`));
  }

  return (
    <div className="flex flex-col gap-4">
      {CATEGORIES.map((category) => {
        const docs = documents.filter((d) => d.category === category);
        // Letters only show once HR has sent some.
        if (category === DocumentCategory.Letters && docs.length === 0) return null;
        return (
          <section
            key={`cat-${category}`}
            className="border-border bg-surface flex flex-col rounded-2xl border p-5"
          >
            <div className="flex items-baseline gap-3 pb-2">
              <h2 className="flex-1 font-medium">{tc(`${category}.title`)}</h2>
              <span className="text-subtle text-xs">{tc(`${category}.hint`)}</span>
            </div>
            {docs.length === 0 ? (
              <p className="text-subtle border-border border-t py-3 text-sm">{t('empty')}</p>
            ) : (
              <ul>
                {docs.map((doc) => (
                  <li
                    key={doc.id}
                    className="border-border flex items-center gap-3 border-t py-2.5"
                  >
                    <span className="bg-surface-raised text-muted flex size-9 shrink-0 items-center justify-center rounded-lg font-mono text-[10px] font-semibold">
                      {extension(doc.fileName)}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <a
                        href={DOCUMENTS_ENDPOINTS.file(doc.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate font-medium hover:underline"
                      >
                        {doc.title}
                      </a>
                      <span className="text-subtle truncate text-xs">
                        {[
                          doc.addedByMe ? t('you') : (doc.addedBy ?? t('someone')),
                          format.dateTime(new Date(doc.createdAt), {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          }),
                          doc.size < 100 * 1024
                            ? `${format.number(Math.max(1, Math.round(doc.size / 1024)))} KB`
                            : `${format.number(doc.size / 1024 / 1024, { maximumFractionDigits: 1 })} MB`,
                        ].join(' · ')}
                      </span>
                    </span>
                    {doc.source === DocumentSource.Hr ? (
                      <Badge variant="info" size="sm">
                        {t('fromHr')}
                      </Badge>
                    ) : doc.source === DocumentSource.Welcome ? (
                      <Badge variant="success" size="sm">
                        {t('fromWelcome')}
                      </Badge>
                    ) : null}
                    {doc.canRemove ? (
                      <span className="flex shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={t('edit', { title: doc.title })}
                          onClick={() => onEdit(doc)}
                        >
                          <PencilIcon size={14} aria-hidden />
                        </Button>
                        <ConfirmDialog
                          trigger={
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={t('remove', { title: doc.title })}
                            >
                              <TrashIcon size={14} aria-hidden />
                            </Button>
                          }
                          title={t('removeTitle', { title: doc.title })}
                          description={t('removeBody')}
                          confirmLabel={t('removeConfirm')}
                          cancelLabel={t('cancel')}
                          tone="destructive"
                          onConfirm={() => confirmRemove(doc)}
                        />
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
