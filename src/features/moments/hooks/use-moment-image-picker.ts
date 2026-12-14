'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { momentsApi } from '../api/moments.api';
import { MOMENT_IMAGE_MAX_BYTES, MOMENT_MAX_IMAGES } from '../constants/moments.constants';
import { ImageRejection, PickedImageStatus } from '../enums/moment.enums';
import { MomentImageTypeSchema, type MomentImageType } from '../schemas/moment.schema';
import { requestMomentImageUploadAction } from '../server/moments.actions';

export interface PickedImage {
  localId: string;
  previewUrl: string;
  status: PickedImageStatus;
  uploadId: string | null;
}

interface UploadJob {
  file: File;
  contentType: MomentImageType;
}

/** Picks photos, uploads each one straight away, and tracks their progress. */
export function useMomentImagePicker() {
  const [images, setImages] = useState<PickedImage[]>([]);
  const [rejection, setRejection] = useState<ImageRejection | null>(null);

  const upload = useMutation({
    mutationFn: async ({ file, contentType }: UploadJob) => {
      const result = await requestMomentImageUploadAction({ contentType, size: file.size });
      if (!result.ok) throw new Error(result.code);
      await momentsApi.uploadImage(result.data, file);
      return result.data.uploadId;
    },
  });

  // Free the preview memory if the screen goes away mid-way.
  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  useEffect(() => () => imagesRef.current.forEach((i) => URL.revokeObjectURL(i.previewUrl)), []);

  const update = (localId: string, patch: Partial<PickedImage>) =>
    setImages((list) => list.map((img) => (img.localId === localId ? { ...img, ...patch } : img)));

  function add(files: FileList | null) {
    if (!files) return;
    setRejection(null);
    const room = MOMENT_MAX_IMAGES - images.length;
    const picked = Array.from(files);
    if (picked.length > room) setRejection(ImageRejection.TooMany);

    for (const file of picked.slice(0, Math.max(room, 0))) {
      const type = MomentImageTypeSchema.safeParse(file.type);
      if (!type.success) {
        setRejection(ImageRejection.WrongType);
        continue;
      }
      if (file.size > MOMENT_IMAGE_MAX_BYTES) {
        setRejection(ImageRejection.TooLarge);
        continue;
      }

      const image: PickedImage = {
        localId: crypto.randomUUID(),
        previewUrl: URL.createObjectURL(file),
        status: PickedImageStatus.Uploading,
        uploadId: null,
      };
      setImages((list) => [...list, image]);
      upload.mutateAsync({ file, contentType: type.data }).then(
        (uploadId) => update(image.localId, { status: PickedImageStatus.Ready, uploadId }),
        () => update(image.localId, { status: PickedImageStatus.Failed }),
      );
    }
  }

  function remove(localId: string) {
    setImages((list) => {
      const gone = list.find((i) => i.localId === localId);
      if (gone) URL.revokeObjectURL(gone.previewUrl);
      return list.filter((i) => i.localId !== localId);
    });
  }

  function reset() {
    images.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    setImages([]);
    setRejection(null);
  }

  return {
    images,
    rejection,
    add,
    remove,
    reset,
    isFull: images.length >= MOMENT_MAX_IMAGES,
    isUploading: images.some((i) => i.status === PickedImageStatus.Uploading),
    uploadIds: images.flatMap((i) =>
      i.status === PickedImageStatus.Ready && i.uploadId ? [i.uploadId] : [],
    ),
  };
}
