'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { uploadToStorage } from '@/shared/lib/direct-upload';
import {
  PHOTO_ERRORS,
  PHOTO_EXPORT_TYPE,
  peopleKeys,
  type PhotoError,
} from '../constants/people.constants';
import {
  clearMyPhotoAction,
  requestPhotoUploadAction,
  setMyPhotoAction,
} from '../server/people.actions';

/** Any failure → a message key. XHR errors all start with "upload_". */
function toPhotoError(error: unknown): PhotoError {
  const code = error instanceof Error ? error.message : '';
  if (code.startsWith('upload_')) return 'upload_failed';
  return PHOTO_ERRORS.find((known) => known === code) ?? 'generic';
}

/** Change or remove my photo: permission → upload to S3 → attach. */
export function useProfilePhoto(employeeId: string) {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<PhotoError | null>(null);

  const refresh = () => {
    for (const queryKey of [
      peopleKeys.details(employeeId),
      peopleKeys.overview(employeeId),
      peopleKeys.history(employeeId),
      peopleKeys.mine(),
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const target = await requestPhotoUploadAction({ contentType: PHOTO_EXPORT_TYPE });
      if (!target.ok) throw new Error(target.code);
      await uploadToStorage(target.data, file, { onProgress: setProgress });
      const saved = await setMyPhotoAction({ uploadId: target.data.uploadId });
      if (!saved.ok) throw new Error(saved.code);
      return saved.data.photoVersion;
    },
    onMutate: () => {
      setError(null);
      setProgress(0);
    },
    onSuccess: refresh,
    onError: (e) => setError(toPhotoError(e)),
    onSettled: () => setProgress(null),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const result = await clearMyPhotoAction({});
      if (!result.ok) throw new Error(result.code);
    },
    onMutate: () => setError(null),
    onSuccess: refresh,
    onError: (e) => setError(toPhotoError(e)),
  });

  return {
    upload: upload.mutate,
    remove: remove.mutate,
    /** 0–100 while uploading, otherwise null. */
    progress,
    error,
    isBusy: upload.isPending || remove.isPending,
  };
}
