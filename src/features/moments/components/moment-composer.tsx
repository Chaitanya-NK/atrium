'use client';

import { useRef, useState, type DragEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar, Button, Combobox, Progress, Textarea } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { HeartIcon, ImageIcon, MegaphoneIcon, UsersIcon } from '@kineticui/icons';
import { usePeopleOptions } from '@/features/people';
import { avatarColor } from '@/shared/utils/avatar.utils';
import {
  MOMENT_IMAGE_MAX_MB,
  MOMENT_IMAGE_TYPES,
  MOMENT_MAX_IMAGES,
  MOMENT_MAX_LENGTH,
  MOMENT_MAX_TAGS,
} from '../constants/moments.constants';
import { MomentKind } from '../enums/moment.enums';
import { useComposerOptions } from '../hooks/use-composer-options';
import { useMomentComposer } from '../hooks/use-moment-composer';
import type { ComposerDraft } from '../types/moment.types';
import { ComposerTool } from './composer-tool';
import { ImageCropDialog, type CropTarget } from './image-crop-dialog';
import { KudosFields } from './kudos-fields';
import { PickedImageGrid } from './picked-image-grid';

/** Show the character counter only when you're getting close to the limit. */
const COUNTER_FROM = MOMENT_MAX_LENGTH * 0.8;

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes('Files');

interface MomentComposerProps {
  /** Opens the composer pre-filled (Wish / Cheer / Welcome). */
  draft?: ComposerDraft;
}

export function MomentComposer({ draft }: MomentComposerProps) {
  const t = useTranslations('moments');
  const composer = useMomentComposer(draft);
  const { picker, form } = composer;
  const options = useComposerOptions();
  const people = usePeopleOptions();
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const me = options.data?.me;
  const peopleChoices = (people.data ?? [])
    .filter((p) => p.id !== me?.id)
    .map((p) => ({ value: p.id, label: p.name }));

  const editingImage = picker.images.find((i) => i.localId === editingId);
  const editingFile = editingId ? picker.fileOf(editingId) : undefined;
  const cropTarget: CropTarget | null =
    editingImage && editingFile
      ? { src: editingImage.previewUrl, name: editingFile.name, type: editingFile.type }
      : null;

  return (
    <form
      onSubmit={composer.submit}
      onDragEnter={(e) => hasFiles(e) && setDragging(true)}
      onDragOver={(e) => hasFiles(e) && e.preventDefault()}
      onDragLeave={(e) => {
        if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)))
          setDragging(false);
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setDragging(false);
        picker.add(Array.from(e.dataTransfer.files));
      }}
      className={cn(
        'bg-surface relative flex flex-col gap-3 rounded-2xl border p-4 transition-colors',
        composer.isAnnouncement
          ? 'border-amber-400/50'
          : composer.isKudos
            ? 'border-accent/60'
            : 'border-border',
      )}
    >
      {dragging ? (
        <div className="border-accent bg-background/85 text-accent pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl border-2 border-dashed text-sm font-medium">
          {t('dropHere')}
        </div>
      ) : null}

      {composer.isAnnouncement ? (
        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-300 uppercase">
          <MegaphoneIcon size={14} /> {t('announcing')}
        </p>
      ) : null}

      <div className="flex gap-3">
        <Avatar
          alt={me?.name ?? ''}
          color={me ? avatarColor(me.id) : undefined}
          className="shrink-0"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Textarea
            {...form.register('body')}
            rows={2}
            autoFocus={draft !== undefined}
            maxLength={MOMENT_MAX_LENGTH}
            placeholder={composer.isKudos ? t('kudosPlaceholder') : t('placeholder')}
            className="min-h-0 resize-none"
            onPaste={(e) => {
              const files = Array.from(e.clipboardData.files);
              if (files.length > 0) {
                e.preventDefault();
                picker.add(files);
              }
            }}
          />

          {composer.isKudos ? (
            <KudosFields
              people={peopleChoices}
              values={options.data?.values ?? []}
              toId={composer.kudosToId}
              onToChange={composer.setKudosToId}
              value={composer.kudosValue}
              onValueChange={composer.setKudosValue}
            />
          ) : null}

          {composer.showTags ? (
            <Combobox
              multiple
              aria-label={t('tools.tag')}
              options={peopleChoices}
              value={composer.taggedIds}
              onValueChange={(ids) => composer.setTaggedIds(ids.slice(0, MOMENT_MAX_TAGS))}
              placeholder={t('tagPlaceholder')}
              searchPlaceholder={t('searchPeople')}
              emptyText={t('noPeople')}
            />
          ) : null}

          <PickedImageGrid
            images={picker.images}
            onRemove={picker.remove}
            onRetry={picker.retry}
            onEdit={setEditingId}
          />

          {picker.isUploading ? (
            <Progress
              size="sm"
              value={picker.overallProgress}
              showValue
              label={t('images.uploading', { count: picker.uploadingCount })}
            />
          ) : null}

          {picker.rejection ? (
            <p className="text-danger text-xs">
              {t(`images.rejections.${picker.rejection}`, {
                max: MOMENT_MAX_IMAGES,
                size: MOMENT_IMAGE_MAX_MB,
              })}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 pl-14">
        <ComposerTool
          icon={<ImageIcon size={15} />}
          label={t('tools.photo')}
          onClick={() => fileInput.current?.click()}
          disabled={picker.isFull}
        />
        <ComposerTool
          icon={<HeartIcon size={15} />}
          label={t('tools.kudos')}
          pressed={composer.isKudos}
          onClick={() => composer.toggleKind(MomentKind.Kudos)}
        />
        <ComposerTool
          icon={<UsersIcon size={15} />}
          label={t('tools.tag')}
          pressed={composer.showTags}
          onClick={composer.toggleTags}
        />
        {options.data?.canAnnounce ? (
          <ComposerTool
            icon={<MegaphoneIcon size={15} />}
            label={t('tools.announcement')}
            pressed={composer.isAnnouncement}
            onClick={() => composer.toggleKind(MomentKind.Announcement)}
          />
        ) : null}

        {composer.body.length >= COUNTER_FROM ? (
          <span className="text-subtle ml-2 font-mono text-xs">
            {t('count', { count: composer.body.length, max: MOMENT_MAX_LENGTH })}
          </span>
        ) : null}
        {composer.create.isError ? (
          <span className="text-danger ml-2 text-xs">{t('postFailed')}</span>
        ) : null}

        <Button
          type="submit"
          className="ml-auto"
          disabled={!composer.canPost}
          loading={composer.create.isPending}
        >
          {picker.isUploading ? t('images.waiting') : t('post')}
        </Button>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept={MOMENT_IMAGE_TYPES.join(',')}
        multiple
        hidden
        onChange={(event) => {
          picker.add(event.target.files);
          event.target.value = '';
        }}
      />

      <ImageCropDialog
        target={cropTarget}
        onCancel={() => setEditingId(null)}
        onDone={(file) => {
          if (editingId) picker.replace(editingId, file);
          setEditingId(null);
        }}
      />
    </form>
  );
}
