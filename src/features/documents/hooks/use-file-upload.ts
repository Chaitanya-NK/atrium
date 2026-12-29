'use client';

import { useCallback, useState } from 'react';
import { uploadToStorage } from '@/shared/lib/direct-upload';
import { documentsApi } from '../api/documents.api';
import { FILE_MAX_BYTES, FILE_TYPES } from '../constants/documents.constants';
import type { FileType } from '../schemas/documents.schema';

export type FileProblem = 'type' | 'size' | 'upload';

const isAllowed = (type: string): type is FileType =>
  (FILE_TYPES as readonly string[]).includes(type);

/** Checks a picked file, then sends it straight to private storage. */
export function useFileUpload() {
  const [progress, setProgress] = useState(0);

  const check = useCallback((file: File): FileProblem | null => {
    if (!isAllowed(file.type)) return 'type';
    if (file.size > FILE_MAX_BYTES) return 'size';
    return null;
  }, []);

  const send = useCallback(
    async (file: File): Promise<{ uploadId: string } | FileProblem> => {
      const problem = check(file);
      if (problem) return problem;
      setProgress(0);
      try {
        const target = await documentsApi.requestUpload({
          contentType: file.type as FileType,
          size: file.size,
        });
        if (!target.ok) return 'upload';
        await uploadToStorage(target.data, file, { onProgress: setProgress });
        return { uploadId: target.data.uploadId };
      } catch {
        return 'upload';
      }
    },
    [check],
  );

  return { check, send, progress };
}
