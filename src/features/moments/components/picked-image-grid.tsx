'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { XIcon } from '@kineticui/icons';
import { PickedImageStatus } from '../enums/moment.enums';
import type { PickedImage } from '../hooks/use-moment-image-picker';

interface PickedImageGridProps {
  images: PickedImage[];
  onRemove: (localId: string) => void;
}

export function PickedImageGrid({ images, onRemove }: PickedImageGridProps) {
  const t = useTranslations('moments.images');
  if (images.length === 0) return null;

  return (
    <ul className="grid grid-cols-4 gap-2">
      {images.map((image) => (
        <li
          key={image.localId}
          className="bg-surface-raised relative aspect-square overflow-hidden rounded-xl"
        >
          {/* A local blob: preview, so next/image adds nothing here. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.previewUrl}
            alt=""
            className={cn(
              'size-full object-cover transition-opacity',
              image.status === PickedImageStatus.Uploading && 'animate-pulse opacity-50',
            )}
          />
          {image.status === PickedImageStatus.Failed ? (
            <span className="bg-danger/80 absolute inset-x-0 bottom-0 px-2 py-1 text-[11px] text-white">
              {t('failed')}
            </span>
          ) : null}
          <button
            type="button"
            aria-label={t('remove')}
            onClick={() => onRemove(image.localId)}
            className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
          >
            <XIcon size={12} />
          </button>
        </li>
      ))}
    </ul>
  );
}
