'use client';

import { useEffect, useRef, useState } from 'react';
import { momentsApi } from '../api/moments.api';
import { MOMENT_IMAGE_MAX_BYTES, MOMENT_MAX_IMAGES } from '../constants/moments.constants';
import { ImageRejection, PickedImageStatus } from '../enums/moment.enums';
import { MomentImageTypeSchema, type MomentImageType } from '../schemas/moment.schema';
import { requestMomentImageUploadAction } from '../server/moments.actions';

export interface PickedImage {
  localId: string;
  previewUrl: string;
  status: PickedImageStatus;
  /** 0–100 while uploading. */
  progress: number;
  uploadId: string | null;
}

interface UploadJob {
  file: File;
  contentType: MomentImageType;
  controller: AbortController;
}

/** Picks photos, uploads each one straight away with progress, and supports retry and cancel. */
export function useMomentImagePicker() {
  const [images, setImages] = useState<PickedImage[]>([]);
  const [rejection, setRejection] = useState<ImageRejection | null>(null);
  // The File objects live outside state: they never affect what's drawn, and retry needs them.
  const jobs = useRef(new Map<string, UploadJob>());

  const update = (localId: string, patch: Partial<PickedImage>) =>
    setImages((list) => list.map((img) => (img.localId === localId ? { ...img, ...patch } : img)));

  async function start(localId: string) {
    const job = jobs.current.get(localId);
    if (!job) return;
    job.controller = new AbortController();
    const { signal } = job.controller;
    update(localId, { status: PickedImageStatus.Uploading, progress: 0, uploadId: null });

    try {
      const result = await requestMomentImageUploadAction({
        contentType: job.contentType,
        size: job.file.size,
      });
      if (!result.ok) throw new Error(result.code);
      await momentsApi.uploadImage(result.data, job.file, {
        signal,
        onProgress: (progress) => update(localId, { progress }),
      });
      update(localId, {
        status: PickedImageStatus.Ready,
        progress: 100,
        uploadId: result.data.uploadId,
      });
    } catch {
      if (!signal.aborted) update(localId, { status: PickedImageStatus.Failed });
    }
  }

  /** Returns the image type if the file is allowed, otherwise records why not. */
  function check(file: File): MomentImageType | null {
    const type = MomentImageTypeSchema.safeParse(file.type);
    if (!type.success) {
      setRejection(ImageRejection.WrongType);
      return null;
    }
    if (file.size > MOMENT_IMAGE_MAX_BYTES) {
      setRejection(ImageRejection.TooLarge);
      return null;
    }
    return type.data;
  }

  function add(files: FileList | File[] | null) {
    if (!files) return;
    setRejection(null);
    const room = MOMENT_MAX_IMAGES - images.length;
    const picked = Array.from(files);
    if (picked.length > room) setRejection(ImageRejection.TooMany);

    for (const file of picked.slice(0, Math.max(room, 0))) {
      const contentType = check(file);
      if (!contentType) continue;
      const localId = crypto.randomUUID();
      jobs.current.set(localId, { file, contentType, controller: new AbortController() });
      setImages((list) => [
        ...list,
        {
          localId,
          previewUrl: URL.createObjectURL(file),
          status: PickedImageStatus.Uploading,
          progress: 0,
          uploadId: null,
        },
      ]);
      void start(localId);
    }
  }

  function remove(localId: string) {
    jobs.current.get(localId)?.controller.abort();
    jobs.current.delete(localId);
    setImages((list) => {
      const gone = list.find((i) => i.localId === localId);
      if (gone) URL.revokeObjectURL(gone.previewUrl);
      return list.filter((i) => i.localId !== localId);
    });
  }

  /** Swap a photo for an edited version and upload it again. */
  function replace(localId: string, file: File) {
    const contentType = check(file);
    if (!contentType) return;
    jobs.current.get(localId)?.controller.abort();
    jobs.current.set(localId, { file, contentType, controller: new AbortController() });
    const old = images.find((i) => i.localId === localId);
    if (old) URL.revokeObjectURL(old.previewUrl);
    update(localId, { previewUrl: URL.createObjectURL(file) });
    void start(localId);
  }

  const fileOf = (localId: string): File | undefined => jobs.current.get(localId)?.file;

  function reset() {
    jobs.current.forEach((job) => job.controller.abort());
    jobs.current.clear();
    images.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    setImages([]);
    setRejection(null);
  }

  // On unmount: stop uploads and free preview memory.
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  useEffect(() => {
    const pending = jobs.current;
    return () => {
      pending.forEach((job) => job.controller.abort());
      imagesRef.current.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    };
  }, []);

  const active = images.filter((i) => i.status !== PickedImageStatus.Failed);
  const uploading = images.filter((i) => i.status === PickedImageStatus.Uploading);

  return {
    images,
    rejection,
    add,
    remove,
    reset,
    retry: (localId: string) => void start(localId),
    isFull: images.length >= MOMENT_MAX_IMAGES,
    isUploading: uploading.length > 0,
    uploadingCount: uploading.length,
    /** Average progress of the photos that haven't failed. */
    overallProgress: active.length
      ? Math.round(active.reduce((sum, i) => sum + i.progress, 0) / active.length)
      : 0,
    uploadIds: images.flatMap((i) =>
      i.status === PickedImageStatus.Ready && i.uploadId ? [i.uploadId] : [],
    ),
    replace,
    fileOf,
  };
}
