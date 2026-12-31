'use client';

import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { uploadToStorage } from '@/shared/lib/direct-upload';
import { knowledgeApi } from '../api/knowledge.api';
import {
  FILE_MAX_BYTES,
  FILE_TYPES,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
  type KbFileType,
  type KbImageType,
  knowledgeKeys,
  type KbSpace,
} from '../constants/knowledge.constants';

export type UploadProblem = 'type' | 'size' | 'upload';

const isFileType = (t: string): t is KbFileType => (FILE_TYPES as readonly string[]).includes(t);
const isImageType = (t: string): t is KbImageType => (IMAGE_TYPES as readonly string[]).includes(t);

/** Sends files straight to storage and attaches them to an entry once they're there. */
export function useFileUploads(entryId: string | null) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const upload = useCallback(
    async (files: File[]): Promise<UploadProblem | null> => {
      if (!entryId) return 'upload';
      for (const f of files) {
        if (!isFileType(f.type)) return 'type';
        if (f.size > FILE_MAX_BYTES) return 'size';
      }
      setBusy(true);
      try {
        const done: { uploadId: string; name: string; size: number }[] = [];
        for (const f of files) {
          const type = f.type as KbFileType;
          const target = await knowledgeApi.requestFileUpload({ contentType: type, size: f.size });
          if (!target.ok) return 'upload';
          await uploadToStorage(target.data, f);
          done.push({ uploadId: target.data.uploadId, name: f.name, size: f.size });
        }
        const added = await knowledgeApi.addFiles({ id: entryId, files: done });
        void queryClient.invalidateQueries({ queryKey: knowledgeKeys.all });
        return added.ok ? null : 'upload';
      } catch {
        return 'upload';
      } finally {
        setBusy(false);
      }
    },
    [entryId, queryClient],
  );
  return { upload, busy };
}

/** Sends a picture to storage, keeps it for the space, and gives back its address. */
export function useImageUpload(space: KbSpace) {
  const [busy, setBusy] = useState(false);
  const upload = useCallback(
    async (file: File): Promise<{ src: string } | { problem: UploadProblem }> => {
      if (!isImageType(file.type)) return { problem: 'type' };
      if (file.size > IMAGE_MAX_BYTES) return { problem: 'size' };
      setBusy(true);
      try {
        const target = await knowledgeApi.requestImageUpload({
          space,
          contentType: file.type,
          size: file.size,
        });
        if (!target.ok) return { problem: 'upload' };
        await uploadToStorage(target.data, file);
        const claimed = await knowledgeApi.claimImage({ space, uploadId: target.data.uploadId });
        if (!claimed.ok) return { problem: 'upload' };
        return { src: `/api/v1/knowledge/images/${target.data.uploadId}` };
      } catch {
        return { problem: 'upload' };
      } finally {
        setBusy(false);
      }
    },
    [space],
  );
  return { upload, busy };
}
