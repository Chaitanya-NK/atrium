'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@kineticui/ui';
import { PlusIcon } from '@kineticui/icons';
import type { DocumentsPage, EmployeeDocument, RequiredItem } from '../schemas/documents.schema';
import { DocumentDialog, type DocumentDialogTarget } from './document-dialog';
import { DocumentList } from './document-list';
import { RequiredCard } from './required-card';
import { RequiredListDialog } from './required-list-dialog';

interface DocumentsViewProps {
  data: DocumentsPage;
  /** Whose documents these are; null: the viewer's own. */
  person: { name: string } | null;
}

/** A person's documents with the required list beside them: their own page, or HR's tab. */
export function DocumentsView({ data, person }: DocumentsViewProps) {
  const t = useTranslations('documents.view');
  const format = useFormatter();
  const [target, setTarget] = useState<DocumentDialogTarget | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const asHr = person !== null && data.canManage;
  const first = person?.name.split(' ')[0] ?? '';

  const addNew = (preset?: RequiredItem) =>
    setTarget({
      employeeId: data.employeeId,
      forName: person?.name ?? null,
      document: null,
      requiredTypeId: preset?.id,
      category: preset?.category,
    });
  const edit = (doc: EmployeeDocument) =>
    setTarget({ employeeId: data.employeeId, forName: person?.name ?? null, document: doc });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="text-muted flex-1 text-sm">
            {asHr
              ? t('countHr', { count: data.documents.length, name: first })
              : t('count', { count: data.documents.length })}
          </span>
          <Button size="sm" onClick={() => addNew()}>
            <PlusIcon size={15} aria-hidden /> {asHr ? t('addFor', { name: first }) : t('add')}
          </Button>
        </div>
        <DocumentList documents={data.documents} onEdit={edit} />
      </div>
      <aside className="flex flex-col gap-4">
        <RequiredCard
          employeeId={data.employeeId}
          required={data.required}
          asHr={asHr}
          firstName={first}
          onUpload={addNew}
          onChangeList={() => setListOpen(true)}
        />
        {asHr && data.activity.length > 0 ? (
          <section className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-5">
            <h2 className="pb-1 font-medium">{t('activity')}</h2>
            {data.activity.map((a, i) => (
              <div
                key={`act-${i}-${a.createdAt}`}
                className="border-border flex flex-col border-t py-2 text-sm"
              >
                <span>
                  {t(`events.${a.kind}`, { who: a.actor ?? t('someone'), title: a.title })}
                </span>
                <span className="text-subtle text-xs">
                  {format.dateTime(new Date(a.createdAt), {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
            ))}
          </section>
        ) : null}
        {asHr ? null : (
          <section className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-5">
            <h2 className="font-medium">{t('goodToKnow')}</h2>
            <p className="text-muted text-sm">{t('privacy')}</p>
          </section>
        )}
      </aside>
      <DocumentDialog target={target} onClose={() => setTarget(null)} />
      <RequiredListDialog open={listOpen} onClose={() => setListOpen(false)} />
    </div>
  );
}
