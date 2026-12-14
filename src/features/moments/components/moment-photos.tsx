'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { cn } from '@kineticui/core';
import { PhotoViewer } from '@/shared/components/media/photo-viewer';

interface MomentPhotosProps {
  images: string[];
  authorName: string;
}

/** 1 photo: wide. 2: side by side. 3: one large plus two stacked. 4: a 2×2 grid. */
export function MomentPhotos({ images, authorName }: MomentPhotosProps) {
  const t = useTranslations('moments.images');
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  if (images.length === 0) return null;

  const photos = images.map((src, i) => ({
    src,
    alt: t('alt', { index: i + 1, name: authorName }),
  }));
  const count = photos.length;

  return (
    <>
      <div
        className={cn(
          'grid gap-1.5',
          count === 1 ? 'grid-cols-1' : 'h-72 grid-cols-2',
          count >= 3 && 'grid-rows-2',
        )}
      >
        {photos.map((photo, i) => (
          <button
            key={photo.src}
            type="button"
            onClick={() => setOpenIndex(i)}
            className={cn(
              'group bg-surface-raised relative overflow-hidden rounded-xl',
              count === 1 && 'aspect-video',
              count === 3 && i === 0 && 'row-span-2',
            )}
          >
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              unoptimized
              sizes="(min-width: 768px) 340px, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </button>
        ))}
      </div>
      <PhotoViewer photos={photos} index={openIndex} onIndexChange={setOpenIndex} />
    </>
  );
}
