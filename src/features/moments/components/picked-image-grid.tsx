'use client';

import { useTranslations } from 'next-intl';
import { ProgressRing } from '@kineticui/ui';
import { CheckIcon, XIcon, PencilIcon } from '@kineticui/icons';
import { PickedImageStatus } from '../enums/moment.enums';
import type { PickedImage } from '../hooks/use-moment-image-picker';

interface PickedImageGridProps {
  images: PickedImage[];
  onRemove: (localId: string) => void;
  onRetry: (localId: string) => void;
  onEdit: (localId: string) => void;
}

export function PickedImageGrid({ images, onRemove, onRetry, onEdit }: PickedImageGridProps) {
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
          <img src={image.previewUrl} alt="" className="size-full object-cover" />

          {image.status === PickedImageStatus.Uploading ? (
            <span className="absolute inset-0 flex items-center justify-center bg-black/55">
              <ProgressRing
                value={image.progress}
                size={48}
                thickness={4}
                aria-label={t('progress')}
                label={<span className="text-[11px] text-white">{image.progress}%</span>}
              />
            </span>
          ) : null}

          {image.status === PickedImageStatus.Failed ? (
            <span className="bg-danger/75 absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-white">
              <span className="text-[11px] font-medium">{t('failed')}</span>
              <button
                type="button"
                onClick={() => onRetry(image.localId)}
                className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] hover:bg-white/30"
              >
                {t('retry')}
              </button>
            </span>
          ) : null}

          {image.status === PickedImageStatus.Ready ? (
            <span
              aria-label={t('ready')}
              className="bg-accent text-accent-foreground absolute bottom-1.5 left-1.5 flex size-5 items-center justify-center rounded-full"
            >
              <CheckIcon size={12} />
            </span>
          ) : null}

          <button
            type="button"
            aria-label={t('edit')}
            onClick={() => onEdit(image.localId)}
            className="absolute top-1 left-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
          >
            <PencilIcon size={12} />
          </button>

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
