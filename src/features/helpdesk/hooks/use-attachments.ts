'use client';

import { useCallback, useRef, useState } from 'react';
import { uploadToStorage } from '@/shared/lib/direct-upload';
import { helpdeskApi } from '../api/helpdesk.api';
import {
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_FILES,
  ATTACHMENT_TYPES,
} from '../constants/helpdesk.constants';
import type { AttachmentType, UploadedFile } from '../schemas/helpdesk.schema';

export interface PickedFile {
  key: string;
  name: string;
  size: number;
  /** 0–100 while sending. */
  progress: number;
  uploadId: string | null;
  /** Why it can't be sent: 'type', 'size' or 'upload'. */
  error: 'type' | 'size' | 'upload' | null;
}

const isAllowed = (type: string): type is AttachmentType =>
  (ATTACHMENT_TYPES as readonly string[]).includes(type);

/** Files for a ticket or reply: each goes straight to storage as soon as it's picked. */
export function useAttachments() {
  const [files, setFiles] = useState<PickedFile[]>([]);
  const counter = useRef(0);

  const patch = useCallback((key: string, change: Partial<PickedFile>) => {
    setFiles((all) => all.map((f) => (f.key === key ? { ...f, ...change } : f)));
  }, []);

  const send = useCallback(
    async (key: string, file: File, type: AttachmentType) => {
      const target = await helpdeskApi.requestUpload({ contentType: type, size: file.size });
      if (!target.ok) {
        patch(key, { error: 'upload' });
        return;
      }
      try {
        await uploadToStorage(target.data, file, {
          onProgress: (p) => patch(key, { progress: p }),
        });
        patch(key, { uploadId: target.data.uploadId, progress: 100 });
      } catch {
        patch(key, { error: 'upload' });
      }
    },
    [patch],
  );

  const add = useCallback(
    (picked: File[]) => {
      const room = ATTACHMENT_MAX_FILES - files.length;
      for (const file of picked.slice(0, Math.max(room, 0))) {
        counter.current += 1;
        const key = `f${counter.current}`;
        const type = file.type;
        const error = !isAllowed(type) ? 'type' : file.size > ATTACHMENT_MAX_BYTES ? 'size' : null;
        setFiles((all) => [
          ...all,
          { key, name: file.name, size: file.size, progress: 0, uploadId: null, error },
        ]);
        if (!error && isAllowed(type)) void send(key, file, type);
      }
    },
    [files.length, send],
  );

  const remove = (key: string) => setFiles((all) => all.filter((f) => f.key !== key));
  const reset = () => setFiles([]);
  const ready: UploadedFile[] = files.flatMap((f) =>
    f.uploadId ? [{ uploadId: f.uploadId, name: f.name, size: f.size }] : [],
  );
  const busy = files.some((f) => !f.uploadId && !f.error);
  const isFull = files.length >= ATTACHMENT_MAX_FILES;
  return { files, add, remove, reset, ready, busy, isFull };
}
