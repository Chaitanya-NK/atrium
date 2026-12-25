'use client';

import { useTranslations } from 'next-intl';
import { Button, CloseButton, FileButton, formatBytes } from '@kineticui/ui';
import { PaperclipIcon } from '@kineticui/icons';
import {
  ATTACHMENT_MAX_FILES,
  ATTACHMENT_MAX_MB,
  ATTACHMENT_TYPES,
} from '../constants/helpdesk.constants';
import type { useAttachments } from '../hooks/use-attachments';

/** The Attach button and the files picked so far, with progress and why one failed. */
export function AttachmentPicker({ picker }: { picker: ReturnType<typeof useAttachments> }) {
  const t = useTranslations('helpdesk.attach');
  return (
    <div className="flex flex-col gap-2">
      {picker.files.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {picker.files.map((f) => (
            <li
              key={f.key}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs ${f.error ? 'border-danger/50 text-danger' : 'border-border'}`}
            >
              <PaperclipIcon size={12} aria-hidden />
              <span className="max-w-[200px] truncate">{f.name}</span>
              <span className="text-subtle">
                {f.error
                  ? t(`errors.${f.error}`, { max: ATTACHMENT_MAX_MB })
                  : f.uploadId
                    ? formatBytes(f.size)
                    : `${f.progress}%`}
              </span>
              <CloseButton
                size="sm"
                aria-label={t('remove', { name: f.name })}
                onClick={() => picker.remove(f.key)}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <FileButton
        accept={ATTACHMENT_TYPES.join(',')}
        multiple
        disabled={picker.isFull}
        onFiles={(files) => picker.add(files)}
      >
        {({ open }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={open}
            disabled={picker.isFull}
            className="self-start"
          >
            <PaperclipIcon size={14} aria-hidden />
            {t('button', { max: ATTACHMENT_MAX_FILES, mb: ATTACHMENT_MAX_MB })}
          </Button>
        )}
      </FileButton>
    </div>
  );
}
