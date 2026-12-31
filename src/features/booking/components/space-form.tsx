'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Button,
  Chip,
  ChipGroup,
  ConfirmDialog,
  Field,
  Input,
  NumberInput,
  Select,
  toast,
} from '@kineticui/ui';
import { TrashIcon } from '@kineticui/icons';
import { DESK_FEATURES, ROOM_FEATURES } from '../constants/booking.constants';
import { useRemoveSpace, useSaveSpace } from '../hooks/use-booking';
import type { SetupSpace } from '../schemas/booking.schema';

interface SpaceFormProps {
  space: SetupSpace;
  floorId: string;
  teams: readonly { id: string; name: string }[];
  onRemoved: () => void;
}

const EVERYONE = 'everyone';

/** A desk's or room's details: name, area, what it has, and who can book it. */
export function SpaceForm({ space, floorId, teams, onRemoved }: SpaceFormProps) {
  const t = useTranslations('booking.setup');
  const tb = useTranslations('booking');
  const save = useSaveSpace();
  const remove = useRemoveSpace();
  const [name, setName] = useState(space.name);
  const [area, setArea] = useState(space.area);
  const [capacity, setCapacity] = useState(space.capacity ?? 4);
  const [features, setFeatures] = useState<string[]>(space.features);
  const [team, setTeam] = useState(space.teamId ?? EVERYONE);
  const options = [
    ...new Set([...(space.kind === 'desk' ? DESK_FEATURES : ROOM_FEATURES), ...space.features]),
  ];
  const errorOf = (code: string) => {
    const key = `errors.${code}` as Parameters<typeof tb>[0];
    return tb.has(key) ? tb(key) : tb('errors.failed');
  };
  const dirty =
    name !== space.name ||
    area !== space.area ||
    (space.kind === 'room' && capacity !== space.capacity) ||
    features.join('|') !== space.features.join('|') ||
    team !== (space.teamId ?? EVERYONE);

  const submit = async () => {
    const r = await save.mutateAsync({
      id: space.id,
      floorId,
      kind: space.kind,
      name,
      area,
      x: space.x,
      y: space.y,
      w: space.w,
      h: space.h,
      capacity: space.kind === 'room' ? capacity : null,
      features,
      teamId: team === EVERYONE ? null : team,
    });
    if (!r.ok) {
      toast.error(errorOf(r.code));
      return;
    }
    toast.success(
      t('saved', { name }),
      r.data.cancelled > 0
        ? { description: t('cancelledFor', { count: r.data.cancelled }) }
        : undefined,
    );
  };

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <h2 className="font-display text-lg font-semibold">
        {space.kind === 'desk'
          ? t('deskTitle', { name: space.name })
          : t('roomTitle', { name: space.name })}
      </h2>
      <Field label={t('name')} htmlFor="space-name">
        <Input
          id="space-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
        />
      </Field>
      <Field label={t('area')} htmlFor="space-area">
        <Input
          id="space-area"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          maxLength={60}
          placeholder={t('areaPlaceholder')}
        />
      </Field>
      {space.kind === 'room' ? (
        <Field label={t('capacity')}>
          <NumberInput
            aria-label={t('capacity')}
            value={capacity}
            onValueChange={setCapacity}
            min={1}
            max={200}
          />
        </Field>
      ) : null}
      <Field label={t('has')}>
        <ChipGroup
          aria-label={t('has')}
          multiple
          value={features}
          onValueChange={setFeatures}
          className="flex-wrap"
        >
          {options.map((f) => (
            <Chip key={f} value={f} size="sm">
              {f}
            </Chip>
          ))}
        </ChipGroup>
      </Field>
      <Field label={t('who')} hint={t('whoHint')}>
        <Select
          aria-label={t('who')}
          value={team}
          onValueChange={setTeam}
          options={[
            { value: EVERYONE, label: t('everyone') },
            ...teams.map((x) => ({ value: x.id, label: x.name })),
          ]}
        />
      </Field>
      <Button onClick={submit} disabled={!dirty || save.isPending || name.trim() === ''}>
        {t('save')}
      </Button>
      <ConfirmDialog
        trigger={
          <Button variant="ghost" className="text-danger">
            <TrashIcon size={14} aria-hidden />{' '}
            {space.kind === 'desk' ? t('removeDesk') : t('removeRoom')}
          </Button>
        }
        title={t('removeTitle', { name: space.name })}
        description={
          space.upcoming > 0 ? t('removeBodyBooked', { count: space.upcoming }) : t('removeBody')
        }
        confirmLabel={t('remove')}
        cancelLabel={t('keep')}
        tone="destructive"
        onConfirm={async () => {
          const r = await remove.mutateAsync(space.id);
          if (!r.ok) {
            toast.error(errorOf(r.code));
            return;
          }
          toast.success(t('removed', { name: space.name }));
          onRemoved();
        }}
      />
    </section>
  );
}
