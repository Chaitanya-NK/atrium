'use client';

import { useTranslations } from 'next-intl';
import { Button, FileButton, Progress } from '@kineticui/ui';
import { UploadIcon } from '@kineticui/icons';
import { PDF_MAX_MB } from '../constants/policies.constants';

/** The "choose a PDF" box shared by the new-policy and new-version dialogs. */
export function PdfPicker({
  file,
  error,
  sending,
  progress,
  onPick,
}: {
  file: File | null;
  error: string | null;
  sending: boolean;
  progress: number;
  onPick: (file: File) => void;
}) {
  const t = useTranslations('policies.file');
  return (
    <div className="flex flex-col gap-2">
      <div className="border-border flex items-center gap-3 rounded-xl border border-dashed p-4">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm">{file ? file.name : t('none')}</span>
          <span className="text-subtle text-xs">{t('rules', { max: PDF_MAX_MB })}</span>
        </span>
        <FileButton
          accept="application/pdf"
          onFiles={(files) => files[0] && onPick(files[0])}
          disabled={sending}
        >
          {({ open }) => (
            <Button type="button" size="sm" variant="outline" onClick={open} disabled={sending}>
              <UploadIcon size={14} aria-hidden /> {file ? t('other') : t('choose')}
            </Button>
          )}
        </FileButton>
      </div>
      {sending ? <Progress size="sm" value={progress} aria-label={t('sending')} /> : null}
      {error ? (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
