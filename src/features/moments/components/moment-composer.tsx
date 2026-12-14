'use client';

import { useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button, Textarea, Progress } from '@kineticui/ui';
import { ImageIcon } from '@kineticui/icons';
import {
  MOMENT_IMAGE_MAX_MB,
  MOMENT_IMAGE_TYPES,
  MOMENT_MAX_IMAGES,
  MOMENT_MAX_LENGTH,
} from '../constants/moments.constants';
import { useMomentImagePicker } from '../hooks/use-moment-image-picker';
import { useCreateMoment } from '../hooks/use-moment-mutations';
import { MomentBodySchema, type MomentBodyInput } from '../schemas/moment.schema';
import { PickedImageGrid } from './picked-image-grid';
import { MomentKind } from '../enums/moment.enums';

export function MomentComposer() {
  const t = useTranslations('moments');
  const create = useCreateMoment();
  const picker = useMomentImagePicker();
  const fileInput = useRef<HTMLInputElement>(null);
  const form = useForm<MomentBodyInput>({
    resolver: zodResolver(MomentBodySchema),
    defaultValues: { body: '' },
  });
  const body = useWatch({ control: form.control, name: 'body' });

  const nothingToPost = body.trim() === '' && picker.uploadIds.length === 0;

  const onSubmit = form.handleSubmit((values) =>
    create.mutate(
      {
        kind: MomentKind.Post,
        body: values.body,
        uploadIds: picker.uploadIds,
        taggedIds: [],
        kudosToId: null,
        kudosValue: null,
      },
      {
        onSuccess: () => {
          form.reset();
          picker.reset();
        },
      },
    ),
  );

  return (
    <form
      onSubmit={onSubmit}
      className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
    >
      <Textarea
        {...form.register('body')}
        rows={3}
        maxLength={MOMENT_MAX_LENGTH}
        placeholder={t('placeholder')}
      />

      <PickedImageGrid images={picker.images} onRemove={picker.remove} onRetry={picker.retry} />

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

      <div className="flex items-center gap-3">
        <input
          ref={fileInput}
          type="file"
          accept={MOMENT_IMAGE_TYPES.join(',')}
          multiple
          hidden
          onChange={(event) => {
            picker.add(event.target.files);
            event.target.value = ''; // so picking the same file again still triggers onChange
          }}
        />
        <button
          type="button"
          disabled={picker.isFull}
          onClick={() => fileInput.current?.click()}
          className="text-muted hover:bg-surface-raised hover:text-foreground flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm disabled:opacity-40"
        >
          <ImageIcon size={16} /> {t('images.add')}
        </button>
        <span className="text-subtle font-mono text-xs">
          {t('count', { count: body.length, max: MOMENT_MAX_LENGTH })}
        </span>
        {create.isError ? <span className="text-danger text-xs">{t('postFailed')}</span> : null}
        <Button
          type="submit"
          className="ml-auto"
          disabled={nothingToPost || picker.isUploading}
          loading={create.isPending}
        >
          {picker.isUploading ? t('images.waiting') : t('post')}
        </Button>
      </div>
    </form>
  );
}
