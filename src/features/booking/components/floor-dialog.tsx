'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Input,
  NumberInput,
  toast,
} from '@kineticui/ui';
import { useSaveFloor } from '../hooks/use-booking';

interface FloorDialogProps {
  locationId: string;
  /** The floor being changed; null adds one. */
  floor: { id: string; name: string; width: number; height: number } | null;
  open: boolean;
  onClose: (savedId?: string) => void;
}

/** Adds a floor to an office, or renames and resizes one. */
export function FloorDialog({ locationId, floor, open, onClose }: FloorDialogProps) {
  const t = useTranslations('booking.setup');
  const tb = useTranslations('booking');
  const save = useSaveFloor();
  const [name, setName] = useState(floor?.name ?? '');
  const [width, setWidth] = useState(floor?.width ?? 40);
  const [height, setHeight] = useState(floor?.height ?? 28);

  const submit = async () => {
    const r = await save.mutateAsync({ id: floor?.id ?? null, locationId, name, width, height });
    if (!r.ok) {
      const key = `errors.${r.code}` as Parameters<typeof tb>[0];
      toast.error(tb.has(key) ? tb(key) : tb('errors.failed'));
      return;
    }
    toast.success(t('floorSaved', { name }));
    onClose(r.data.id);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{floor ? t('editFloor') : t('addFloor')}</DialogTitle>
          <DialogDescription>{t('floorHint')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Field label={t('name')} htmlFor="floor-name">
            <Input
              id="floor-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder={t('floorPlaceholder')}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label={t('width')}>
              <NumberInput
                aria-label={t('width')}
                value={width}
                onValueChange={setWidth}
                min={10}
                max={200}
              />
            </Field>
            <Field label={t('height')}>
              <NumberInput
                aria-label={t('height')}
                value={height}
                onValueChange={setHeight}
                min={10}
                max={200}
              />
            </Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onClose()}>
            {t('keep')}
          </Button>
          <Button onClick={submit} disabled={save.isPending || name.trim() === ''}>
            {floor ? t('save') : t('addFloor')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
