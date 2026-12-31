'use client';

import { useTranslations } from 'next-intl';
import { Button, CloseButton, FileButton, formatBytes, toast } from '@kineticui/ui';
import { PaperclipIcon } from '@kineticui/icons';
import { FILE_MAX, FILE_MAX_MB, FILE_TYPES } from '../constants/concerns.constants';
import { fileProblem } from '../utils/concerns.utils';

/** Files picked to send with a report or a reply. They upload once the report or reply exists. */
export function EvidencePicker({
  files,
  onChange,
  disabled,
  already = 0,
}: {
  files: readonly File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
  /** Files the case has already: the limit is per case. */
  already?: number;
}) {
  const t = useTranslations('concerns.files');
  const add = (picked: readonly File[]) => {
    const next = [...files];
    for (const file of picked) {
      const problem = fileProblem(file, already + next.length);
      if (problem) {
        toast.error(t(`problems.${problem}`, { name: file.name, max: FILE_MAX, mb: FILE_MAX_MB }));
        continue;
      }
      next.push(file);
    }
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-2">
      {files.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="border-border flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs"
            >
              <PaperclipIcon size={12} aria-hidden />
              <span className="max-w-[220px] truncate">{f.name}</span>
              <span className="text-subtle">{formatBytes(f.size)}</span>
              <CloseButton
                size="sm"
                aria-label={t('remove', { name: f.name })}
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                disabled={disabled}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <FileButton
        accept={FILE_TYPES.join(',')}
        multiple
        disabled={disabled || already + files.length >= FILE_MAX}
        onFiles={add}
      >
        {({ open }) => (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={open}
            disabled={disabled || already + files.length >= FILE_MAX}
            className="self-start"
          >
            <PaperclipIcon size={14} aria-hidden />
            {t('add')}
          </Button>
        )}
      </FileButton>
    </div>
  );
}
