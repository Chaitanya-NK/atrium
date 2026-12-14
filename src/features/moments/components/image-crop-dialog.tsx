'use client';

import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Dialog } from 'radix-ui';
import { useTranslations } from 'next-intl';
import { Button, ImageCropper, SegmentedControl } from '@kineticui/ui';
import { RotateCwIcon } from '@kineticui/icons';
import { IMAGE_EXPORT_MAX_WIDTH, IMAGE_EXPORT_QUALITY } from '@/shared/constants/image.constants';
import { dataUrlToFile, loadImage, rotateClockwise } from '@/shared/utils/image.utils';
import { CROP_ASPECTS, CROP_ASPECT_RATIOS } from '../constants/moments.constants';
import { CropAspect } from '../enums/moment.enums';

export interface CropTarget {
  src: string;
  name: string;
  type: string;
}

interface ImageCropDialogProps {
  target: CropTarget | null;
  onCancel: () => void;
  onDone: (file: File) => void;
}

export function ImageCropDialog({ target, onCancel, onDone }: ImageCropDialogProps) {
  const t = useTranslations('moments.crop');
  return (
    <Dialog.Root open={target !== null} onOpenChange={(open) => !open && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="border-border bg-surface fixed top-1/2 left-1/2 z-50 flex w-[min(92vw,560px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border p-5 outline-none"
        >
          <Dialog.Title className="text-[15px] font-semibold">{t('title')}</Dialog.Title>
          {/* A new photo gets a fresh editor: key resets rotation, aspect and zoom. */}
          {target ? (
            <CropEditor key={target.src} target={target} onCancel={onCancel} onDone={onDone} />
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CropEditor({
  target,
  onCancel,
  onDone,
}: { target: CropTarget } & Omit<ImageCropDialogProps, 'target'>) {
  const t = useTranslations('moments.crop');
  const cropper = useRef<ComponentRef<typeof ImageCropper>>(null);
  const rotatedUrls = useRef<string[]>([]);
  const [src, setSrc] = useState(target.src);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [aspect, setAspect] = useState<CropAspect>(CropAspect.Original);
  const [busy, setBusy] = useState(false);

  // Natural size of the current (possibly rotated) image, for "Original" and the export width.
  useEffect(() => {
    let alive = true;
    void loadImage(src).then(
      (img) => alive && setSize({ w: img.naturalWidth, h: img.naturalHeight }),
    );
    return () => {
      alive = false;
    };
  }, [src]);

  // Free the rotated copies when the editor closes.
  useEffect(() => {
    const urls = rotatedUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const ratio =
    aspect === CropAspect.Original ? (size ? size.w / size.h : 1) : CROP_ASPECT_RATIOS[aspect];

  async function rotate() {
    setBusy(true);
    try {
      const url = await rotateClockwise(src, target.type);
      rotatedUrls.current.push(url);
      setSize(null);
      setSrc(url);
    } finally {
      setBusy(false);
    }
  }

  function apply() {
    const width = Math.min(IMAGE_EXPORT_MAX_WIDTH, size?.w ?? IMAGE_EXPORT_MAX_WIDTH);
    const dataUrl = cropper.current?.getCroppedImage({
      size: width,
      type: target.type,
      quality: IMAGE_EXPORT_QUALITY,
    });
    if (dataUrl) onDone(dataUrlToFile(dataUrl, target.name));
  }

  return (
    <>
      {size ? (
        <ImageCropper key={`${src}-${aspect}`} ref={cropper} src={src} aspect={ratio} />
      ) : (
        <div className="bg-surface-raised aspect-video animate-pulse rounded-2xl" />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          aria-label={t('aspect')}
          className="[&_button]:whitespace-nowrap"
          options={CROP_ASPECTS.map((value) => ({ value, label: t(value) }))}
          value={aspect}
          defaultValue={CropAspect.Original}
          onValueChange={(value) =>
            setAspect(CROP_ASPECTS.find((a) => a === value) ?? CropAspect.Original)
          }
        />
        <Button variant="outline" onClick={rotate} disabled={busy}>
          <RotateCwIcon size={15} /> {t('rotate')}
        </Button>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          {t('cancel')}
        </Button>
        <Button onClick={apply} disabled={!size || busy}>
          {t('apply')}
        </Button>
      </div>
    </>
  );
}
