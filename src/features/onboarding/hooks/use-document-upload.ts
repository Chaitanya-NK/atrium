'use client';

import { useCallback, useRef, useState } from 'react';
import { uploadToStorage } from '@/shared/lib/direct-upload';
import { welcomeApi } from '../api/welcome.api';
import { DOCUMENT_MAX_BYTES, DOCUMENT_TYPES } from '../constants/onboarding.constants';
import type { DocumentKind } from '../enums/onboarding.enums';
import type { DocumentType } from '../schemas/welcome.schema';
import { useAddDocuments } from './use-welcome';

const isAllowed = (type: string): type is DocumentType =>
  (DOCUMENT_TYPES as readonly string[]).includes(type);

export type UploadProblem = 'type' | 'size' | 'upload' | 'save';

/** Sends picked files straight to storage, then files them on the checklist as one kind. */
export function useDocumentUpload(onboardingId: string) {
  const add = useAddDocuments();
  const [busy, setBusy] = useState<DocumentKind | null>(null);
  const [progress, setProgress] = useState(0);
  const sending = useRef(false);

  const upload = useCallback(
    async (kind: DocumentKind, picked: File[]): Promise<UploadProblem | null> => {
      if (sending.current || picked.length === 0) return null;
      for (const file of picked) {
        if (!isAllowed(file.type)) return 'type';
        if (file.size > DOCUMENT_MAX_BYTES) return 'size';
      }
      sending.current = true;
      setBusy(kind);
      setProgress(0);
      try {
        const done: { uploadId: string; name: string; size: number }[] = [];
        for (const [i, file] of picked.entries()) {
          const type = file.type as DocumentType;
          const target = await welcomeApi.requestUpload({ contentType: type, size: file.size });
          if (!target.ok) return 'upload';
          await uploadToStorage(target.data, file, {
            onProgress: (p) => setProgress(Math.round(((i + p / 100) / picked.length) * 100)),
          });
          done.push({ uploadId: target.data.uploadId, name: file.name, size: file.size });
        }
        const result = await add.mutateAsync({ onboardingId, kind, files: done });
        return result.ok ? null : 'save';
      } catch {
        return 'upload';
      } finally {
        sending.current = false;
        setBusy(null);
      }
    },
    [add, onboardingId],
  );

  return { upload, busy, progress };
}
