'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Dialog } from 'radix-ui';
import { useTranslations } from 'next-intl';
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from '@kineticui/icons';

export interface ViewerPhoto {
  src: string;
  alt: string;
}

interface PhotoViewerProps {
  photos: ViewerPhoto[];
  /** The open photo, or null when closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
}

const SWIPE_THRESHOLD_PX = 80;

/** Full-screen photo viewer with arrow keys and swipe. Adapted from Kinetic's Lightbox, but controlled. */
export function PhotoViewer({ photos, index, onIndexChange }: PhotoViewerProps) {
  const t = useTranslations('common.photoViewer');
  const open = index !== null;
  const current = index !== null ? photos[index] : undefined;
  const many = photos.length > 1;

  const go = (step: number) => {
    if (index !== null) onIndexChange((index + step + photos.length) % photos.length);
  };

  // Arrow keys: depends only on plain values, so it re-subscribes only when they change.
  useEffect(() => {
    if (index === null) return;
    const count = photos.length;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') onIndexChange((index + 1) % count);
      if (event.key === 'ArrowLeft') onIndexChange((index - 1 + count) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, photos.length, onIndexChange]);

  return (
    <Dialog.Root open={open} onOpenChange={(isOpen) => !isOpen && onIndexChange(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none"
        >
          <Dialog.Title className="sr-only">{current?.alt ?? t('title')}</Dialog.Title>
          {many && index !== null ? (
            <span className="absolute top-5 left-5 font-mono text-xs text-white/60">
              {t('position', { current: index + 1, total: photos.length })}
            </span>
          ) : null}
          <Dialog.Close
            aria-label={t('close')}
            className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <XIcon size={18} />
          </Dialog.Close>

          <AnimatePresence initial={false} mode="popLayout">
            {current ? (
              <motion.img
                key={current.src}
                src={current.src}
                alt={current.alt}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                drag={many ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -SWIPE_THRESHOLD_PX) go(1);
                  else if (info.offset.x > SWIPE_THRESHOLD_PX) go(-1);
                }}
                className="max-h-[85vh] max-w-full rounded-xl object-contain"
              />
            ) : null}
          </AnimatePresence>

          {many ? (
            <>
              <button
                type="button"
                aria-label={t('previous')}
                onClick={() => go(-1)}
                className="absolute left-4 flex size-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronLeftIcon size={20} />
              </button>
              <button
                type="button"
                aria-label={t('next')}
                onClick={() => go(1)}
                className="absolute right-4 flex size-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronRightIcon size={20} />
              </button>
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
