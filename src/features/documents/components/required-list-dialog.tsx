'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  toast,
} from '@kineticui/ui';
import { TrashIcon } from '@kineticui/icons';
import { ADD_CATEGORIES, REQUIRED_TITLE_MAX } from '../constants/documents.constants';
import { DocumentCategory } from '../enums/documents.enums';
import {
  useRemoveRequiredType,
  useRequiredTypes,
  useSaveRequiredType,
} from '../hooks/use-documents';
import type { RequiredType } from '../schemas/documents.schema';

/** HR's list of documents everyone needs: add, rename, recategorise, remove. */
export function RequiredListDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('documents.requiredList');
  const types = useRequiredTypes();
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('subtitle')}</DialogDescription>
        </DialogHeader>
        {open && types.data ? (
          <div className="flex flex-col gap-2">
            {types.data.types.map((type) => (
              <TypeRow key={`${type.id}-${type.title}-${type.category}`} type={type} />
            ))}
            <TypeRow key={`new-${types.data.types.length}`} type={null} />
          </div>
        ) : null}
        <div className="flex justify-end">
          <Button onClick={onClose}>{t('done')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TypeRow({ type }: { type: RequiredType | null }) {
  const t = useTranslations('documents.requiredList');
  const tc = useTranslations('documents.categories');
  const save = useSaveRequiredType();
  const remove = useRemoveRequiredType();
  const [title, setTitle] = useState(type?.title ?? '');
  const [category, setCategory] = useState<DocumentCategory>(type?.category ?? DocumentCategory.Id);
  const changed = !type || title.trim() !== type.title || category !== type.category;

  async function submit() {
    const result = await save.mutateAsync({ id: type?.id ?? '', title, category });
    if (!result.ok) {
      toast.error(t(`errors.${result.code}`, { max: REQUIRED_TITLE_MAX }));
      return;
    }
    toast.success(type ? t('saved') : t('added', { title: title.trim() }));
    if (!type) setTitle('');
  }

  async function drop() {
    if (!type) return;
    const result = await remove.mutateAsync({ id: type.id });
    if (result.ok) toast.success(t('removed', { title: type.title }));
    else toast.error(t('errors.not_found'));
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        aria-label={type ? t('nameOf', { title: type.title }) : t('newName')}
        value={title}
        maxLength={REQUIRED_TITLE_MAX}
        placeholder={type ? undefined : t('newPlaceholder')}
        onChange={(e) => setTitle(e.target.value)}
        wrapperClassName="flex-1"
      />
      <div className="w-36 shrink-0">
        <Select
          aria-label={t('categoryOf', { title: title || t('newName') })}
          value={category}
          onValueChange={(v) => setCategory(v as DocumentCategory)}
          options={ADD_CATEGORIES.map((c) => ({ value: c, label: tc(`${c}.short`) }))}
        />
      </div>
      <Button
        size="sm"
        variant={type ? 'outline' : 'primary'}
        className="w-16"
        disabled={!changed || !title.trim()}
        loading={save.isPending}
        onClick={submit}
      >
        {type ? t('save') : t('add')}
      </Button>
      {type ? (
        <Button
          size="sm"
          variant="ghost"
          aria-label={t('remove', { title: type.title })}
          loading={remove.isPending}
          onClick={drop}
        >
          <TrashIcon size={14} aria-hidden />
        </Button>
      ) : (
        <span className="w-9" />
      )}
    </div>
  );
}
