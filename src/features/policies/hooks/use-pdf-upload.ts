'use client';

import { useCallback, useState } from 'react';
import { uploadToStorage } from '@/shared/lib/direct-upload';
import { policiesApi } from '../api/policies.api';
import { PDF_MAX_BYTES } from '../constants/policies.constants';

export type PdfProblem = 'type' | 'size' | 'upload';

/** Checks a picked policy PDF, then sends it straight to private storage. */
export function usePdfUpload() {
  const [progress, setProgress] = useState(0);

  const check = useCallback((file: File): PdfProblem | null => {
    if (file.type !== 'application/pdf') return 'type';
    if (file.size > PDF_MAX_BYTES) return 'size';
    return null;
  }, []);

  const send = useCallback(
    async (file: File): Promise<{ uploadId: string } | PdfProblem> => {
      const problem = check(file);
      if (problem) return problem;
      setProgress(0);
      try {
        const target = await policiesApi.requestUpload({
          contentType: 'application/pdf',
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
