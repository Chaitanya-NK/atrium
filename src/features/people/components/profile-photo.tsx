'use client';

import { useEffect, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import { Dialog } from 'radix-ui';
import { useTranslations } from 'next-intl';
import { Avatar, Button, ImageCropper, Progress } from '@kineticui/ui';
import { CameraIcon, XIcon } from '@kineticui/icons';
import { dataUrlToFile } from '@/shared/utils/image.utils';
import {
  PHOTO_EXPORT_QUALITY,
  PHOTO_EXPORT_TYPE,
  PHOTO_FILE_NAME,
  PHOTO_OUTPUT_SIZE,
  PHOTO_TYPES,
} from '../constants/people.constants';
import { useProfilePhoto } from '../hooks/use-profile-photo';
import { PersonAvatar } from './person-avatar';

interface ProfilePhotoProps {
  employeeId: string;
  name: string;
  photoVersion: number | null;
  /** Your own profile: the avatar becomes a button that opens the editor. */
  editable: boolean;
  /** Dot in the corner: today's status. */
  status?: ComponentProps<typeof Avatar>['status'];
}

/**
 * Kinetic's largest Avatar is xl (80px); the profile hero is 128px with a ring that cuts it
 * out of the cover. These reach into Avatar's two direct children: the circle and the status dot.
 * (When Kinetic gets a 2xl size, this becomes size="2xl".)
 */
const HERO_AVATAR_CLASS = [
  '[&>span:first-child]:size-32 [&>span:first-child]:text-4xl',
  '[&>span:first-child]:border-[5px] [&>span:first-child]:border-background',
  '[&>[role=img]]:right-2 [&>[role=img]]:bottom-2 [&>[role=img]]:size-6 [&>[role=img]]:border-4',
].join(' ');

export function ProfilePhoto({
  employeeId,
  name,
  photoVersion,
  editable,
  status,
}: ProfilePhotoProps) {
  const t = useTranslations('people.photo');
  const [open, setOpen] = useState(false);
  const avatar = (
    <PersonAvatar
      id={employeeId}
      name={name}
      photoVersion={photoVersion}
      size="xl"
      status={status}
      className={HERO_AVATAR_CLASS}
    />
  );

  if (!editable) return <div className="shrink-0">{avatar}</div>;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={t('change')}
          className="group relative shrink-0 rounded-full outline-offset-4"
        >
          {avatar}
          <span
            aria-hidden="true"
            className="absolute inset-[5px] flex items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <CameraIcon size={20} />
          </span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="border-border bg-surface fixed top-1/2 left-1/2 z-50 flex w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border p-5 outline-none"
        >
          <div className="flex items-center">
            <Dialog.Title className="text-[15px] font-semibold">{t('title')}</Dialog.Title>
            <Dialog.Close
              aria-label={t('cancel')}
              className="text-subtle hover:bg-surface-raised ml-auto rounded-lg p-1.5"
            >
              <XIcon size={16} />
            </Dialog.Close>
          </div>
          {/* Content unmounts when the dialog closes, so every opening starts fresh. */}
          <PhotoEditor
            employeeId={employeeId}
            name={name}
            photoVersion={photoVersion}
            onDone={() => setOpen(false)}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PhotoEditor({
  employeeId,
  name,
  photoVersion,
  onDone,
}: Omit<ProfilePhotoProps, 'editable'> & { onDone: () => void }) {
  const t = useTranslations('people.photo');
  const photo = useProfilePhoto(employeeId);
  const cropper = useRef<ComponentRef<typeof ImageCropper>>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [notImage, setNotImage] = useState(false);

  // Free each preview when it's replaced, and the last one when the dialog closes.
  useEffect(
    () => () => {
      if (src) URL.revokeObjectURL(src);
    },
    [src],
  );

  function pick(file: File | undefined) {
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    setNotImage(!isImage);
    if (isImage) setSrc(URL.createObjectURL(file));
  }

  function save() {
    const dataUrl = cropper.current?.getCroppedImage({
      size: PHOTO_OUTPUT_SIZE,
      type: PHOTO_EXPORT_TYPE,
      quality: PHOTO_EXPORT_QUALITY,
    });
    if (dataUrl) photo.upload(dataUrlToFile(dataUrl, PHOTO_FILE_NAME), { onSuccess: onDone });
  }

  const error = notImage ? 'not_a_photo' : photo.error;
  const hasPhoto = photoVersion !== null;

  return (
    <>
      {src ? (
        <>
          <ImageCropper ref={cropper} src={src} aspect={1} round />
          <p className="text-subtle text-xs">{t('hint')}</p>
        </>
      ) : (
        <div className="flex flex-col items-center gap-4 py-4">
          <PersonAvatar id={employeeId} name={name} photoVersion={photoVersion} size="xl" />
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            {t(hasPhoto ? 'replace' : 'upload')}
          </Button>
        </div>
      )}

      {photo.progress !== null ? (
        <Progress size="sm" value={photo.progress} showValue label={t('uploading')} />
      ) : null}

      {error ? (
        <p role="alert" className="text-danger text-xs">
          {t(`errors.${error}`)}
        </p>
      ) : null}

      <div className="flex items-center gap-2">
        {!src && hasPhoto ? (
          <Button
            variant="ghost"
            className="text-danger"
            disabled={photo.isBusy}
            onClick={() => photo.remove(undefined, { onSuccess: onDone })}
          >
            {t('remove')}
          </Button>
        ) : null}
        {src ? (
          <>
            <Button variant="ghost" disabled={photo.isBusy} onClick={() => setSrc(null)}>
              {t('back')}
            </Button>
            <Button className="ml-auto" disabled={photo.isBusy} onClick={save}>
              {t('save')}
            </Button>
          </>
        ) : null}
      </div>

      <input
        ref={fileInput}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        hidden
        onChange={(event) => {
          pick(event.target.files?.[0]);
          event.target.value = ''; // picking the same file again still fires onChange
        }}
      />
    </>
  );
}
