'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, FileButton, Progress, toast } from '@kineticui/ui';
import { FileTextIcon, TrashIcon, UploadIcon } from '@kineticui/icons';
import {
  DOCUMENT_MAX_FILES,
  DOCUMENT_MAX_MB,
  DOCUMENT_TYPES,
  ONBOARDING_ENDPOINTS,
} from '../constants/onboarding.constants';
import { DocumentKind } from '../enums/onboarding.enums';
import { useDocumentUpload } from '../hooks/use-document-upload';
import { useRemoveDocument } from '../hooks/use-welcome';
import type { JoinerDocument } from '../schemas/welcome.schema';
import { WelcomeDialogFrame } from './welcome-dialog-frame';

const KINDS: readonly DocumentKind[] = Object.values(DocumentKind);

interface DocumentsDialogProps {
  onboardingId: string;
  documents: readonly JoinerDocument[];
  open: boolean;
  onClose: () => void;
}

/** ID proof and the signed contract: PDFs or photos, straight to private storage. */
export function DocumentsDialog({ onboardingId, documents, open, onClose }: DocumentsDialogProps) {
  const t = useTranslations('onboarding.documents');
  const format = useFormatter();
  const { upload, busy, progress } = useDocumentUpload(onboardingId);
  const remove = useRemoveDocument();
  const [removing, setRemoving] = useState<string | null>(null);

  async function send(kind: DocumentKind, files: File[]) {
    const problem = await upload(kind, files);
    if (problem) toast.error(t(`errors.${problem}`, { max: DOCUMENT_MAX_MB }));
    else toast.success(t('added', { count: files.length }));
  }

  async function drop(doc: JoinerDocument) {
    setRemoving(doc.id);
    const result = await remove.mutateAsync({ documentId: doc.id });
    setRemoving(null);
    if (!result.ok) toast.error(t('removeFailed'));
  }

  return (
    <WelcomeDialogFrame
      open={open}
      onClose={onClose}
      title={t('title')}
      description={t('subtitle')}
    >
      <div className="flex flex-col gap-4">
        {KINDS.map((kind) => {
          const mine = documents.filter((d) => d.kind === kind);
          return (
            <section
              key={`kind-${kind}`}
              className="border-border flex flex-col gap-3 rounded-xl border p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-medium">{t(`kinds.${kind}.title`)}</h3>
                  <p className="text-subtle text-xs">{t(`kinds.${kind}.hint`)}</p>
                </div>
                <FileButton
                  accept={DOCUMENT_TYPES.join(',')}
                  multiple
                  disabled={busy !== null || mine.length >= DOCUMENT_MAX_FILES}
                  onFiles={(files) =>
                    void send(kind, files.slice(0, DOCUMENT_MAX_FILES - mine.length))
                  }
                >
                  {({ open: pick }) => (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={pick}
                      loading={busy === kind}
                      disabled={busy !== null || mine.length >= DOCUMENT_MAX_FILES}
                    >
                      <UploadIcon size={14} aria-hidden /> {t('upload')}
                    </Button>
                  )}
                </FileButton>
              </div>
              {busy === kind ? (
                <Progress size="sm" value={progress} aria-label={t('sending')} />
              ) : null}
              {mine.length === 0 ? (
                <p className="text-subtle text-sm">{t('none')}</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {mine.map((doc) => (
                    <li key={doc.id} className="flex items-center gap-2 text-sm">
                      <FileTextIcon size={15} aria-hidden className="text-muted shrink-0" />
                      <a
                        href={ONBOARDING_ENDPOINTS.document(doc.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="min-w-0 flex-1 truncate hover:underline"
                      >
                        {doc.fileName}
                      </a>
                      <span className="text-subtle shrink-0 text-xs">
                        {format.number(doc.size / 1024 / 1024, { maximumFractionDigits: 1 })} MB
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t('remove', { name: doc.fileName })}
                        loading={removing === doc.id}
                        onClick={() => drop(doc)}
                      >
                        <TrashIcon size={14} aria-hidden />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
        <p className="text-subtle text-xs">{t('rules', { max: DOCUMENT_MAX_MB })}</p>
        <div className="flex justify-end">
          <Button onClick={onClose}>{t('done')}</Button>
        </div>
      </div>
    </WelcomeDialogFrame>
  );
}
