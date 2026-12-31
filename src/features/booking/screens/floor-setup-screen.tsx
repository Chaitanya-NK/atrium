'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  SegmentedControl,
  Select,
  Skeleton,
  toast,
  ToggleGroup,
  ToggleGroupItem,
} from '@kineticui/ui';
import {
  ArmchairIcon,
  DoorOpenIcon,
  MousePointerIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '@kineticui/icons';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { todayIn } from '@/shared/utils/date.utils';
import { BlockCard } from '../components/block-card';
import { FloorDialog } from '../components/floor-dialog';
import { FloorEditor, type Box, type EditorTool } from '../components/floor-editor';
import { SpaceForm } from '../components/space-form';
import { NEW_SPACE } from '../constants/booking.constants';
import { useDeleteFloor, useSaveSpace, useSetupFloor, useSetupOffices } from '../hooks/use-booking';
import type { SetupSpace } from '../schemas/booking.schema';

/** The next free name like D-07 for a new desk on a floor. */
function nextName(spaces: readonly SetupSpace[], kind: 'desk' | 'room', fallback: string): string {
  const taken = new Set(spaces.map((s) => s.name.toLowerCase()));
  const sample = spaces.find((s) => s.kind === kind && /^[A-Za-z]+-\d+$/.test(s.name));
  const prefix = kind === 'desk' ? (sample?.name.split('-')[0] ?? 'D') : null;
  for (let n = 1; n < 1000; n++) {
    const name = prefix ? `${prefix}-${String(n).padStart(2, '0')}` : `${fallback} ${n}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
  return `${fallback} ${Date.now()}`;
}

export function FloorSetupScreen() {
  const t = useTranslations('booking.setup');
  const tb = useTranslations('booking');
  const today = todayIn(APP_TIME_ZONE);
  const offices = useSetupOffices();
  const [officeId, setOfficeId] = useState<string | null>(null);
  const [floorId, setFloorId] = useState<string | null>(null);
  const [tool, setTool] = useState<EditorTool>('select');
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<Record<string, Box>>({});
  const [dialog, setDialog] = useState<'add' | 'edit' | null>(null);
  const save = useSaveSpace();
  const deleteFloor = useDeleteFloor();

  const list = offices.data?.offices ?? [];
  const office = list.find((o) => o.locationId === officeId) ?? list[0] ?? null;
  const floor = office?.floors.find((f) => f.id === floorId) ?? office?.floors[0] ?? null;
  const setup = useSetupFloor(floor?.id ?? null);
  const spaces = setup.data?.spaces ?? [];
  const chosen = spaces.find((s) => s.id === selected) ?? null;
  const errorOf = (code: string) => {
    const key = `errors.${code}` as Parameters<typeof tb>[0];
    return tb.has(key) ? tb(key) : tb('errors.failed');
  };

  const place = async (x: number, y: number) => {
    if (!floor || tool === 'select') return;
    const size = NEW_SPACE[tool];
    const box = {
      x: Math.min(x, floor.width - size.w),
      y: Math.min(y, floor.height - size.h),
      w: size.w,
      h: size.h,
    };
    const r = await save.mutateAsync({
      id: null,
      floorId: floor.id,
      kind: tool,
      name: nextName(spaces, tool, t('newRoom')),
      area: '',
      ...box,
      capacity: tool === 'room' ? NEW_SPACE.room.capacity : null,
      features: [],
      teamId: null,
    });
    if (!r.ok) {
      toast.error(errorOf(r.code));
      return;
    }
    setSelected(r.data.id);
    setTool('select');
  };

  const change = async (s: SetupSpace, box: Box) => {
    if (!floor) return;
    setPending((p) => ({ ...p, [s.id]: box }));
    const r = await save.mutateAsync({
      id: s.id,
      floorId: floor.id,
      kind: s.kind,
      name: s.name,
      area: s.area,
      ...box,
      capacity: s.capacity,
      features: s.features,
      teamId: s.teamId,
    });
    if (!r.ok) toast.error(errorOf(r.code));
    // Drop the stand-in once fresh data is in, so the space doesn't jump back for a moment.
    await setup.refetch();
    setPending((p) => Object.fromEntries(Object.entries(p).filter(([id]) => id !== s.id)));
  };

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button asChild variant="outline">
          <Link href={ROUTES.booking}>
            <ArmchairIcon size={15} aria-hidden /> {t('back')}
          </Link>
        </Button>
      </header>

      {offices.isPending ? (
        <Skeleton className="h-[560px] rounded-2xl" />
      ) : !office ? (
        <EmptyState icon={<ArmchairIcon />} title={t('noOffices')} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              aria-label={tb('office')}
              value={office.locationId}
              onValueChange={(v) => {
                setOfficeId(v);
                setFloorId(null);
                setSelected(null);
              }}
              options={list.map((o) => ({ value: o.locationId, label: o.name }))}
              className="w-48"
            />
            {floor ? (
              <SegmentedControl
                aria-label={tb('floor')}
                defaultValue={floor.id}
                value={floor.id}
                onValueChange={(v) => {
                  setFloorId(v);
                  setSelected(null);
                }}
                options={office.floors.map((f) => ({ value: f.id, label: f.name }))}
                className="whitespace-nowrap"
              />
            ) : null}
            <Button variant="outline" size="sm" onClick={() => setDialog('add')}>
              <PlusIcon size={14} aria-hidden /> {t('addFloor')}
            </Button>
            {floor ? (
              <Button variant="ghost" size="sm" onClick={() => setDialog('edit')}>
                <PencilIcon size={14} aria-hidden /> {t('editFloor')}
              </Button>
            ) : null}
            {floor && spaces.length === 0 && !setup.isPending ? (
              <ConfirmDialog
                trigger={
                  <Button variant="ghost" size="sm" className="text-danger">
                    <TrashIcon size={14} aria-hidden /> {t('deleteFloor')}
                  </Button>
                }
                title={t('deleteFloorTitle', { name: floor.name })}
                description={t('deleteFloorBody')}
                confirmLabel={t('deleteFloor')}
                cancelLabel={t('keep')}
                tone="destructive"
                onConfirm={async () => {
                  const r = await deleteFloor.mutateAsync(floor.id);
                  if (!r.ok) toast.error(errorOf(r.code));
                  else setFloorId(null);
                }}
              />
            ) : null}
          </div>

          {!floor ? (
            <EmptyState
              icon={<ArmchairIcon />}
              title={t('noFloors', { office: office.name })}
              description={t('noFloorsHint')}
            />
          ) : (
            <div className="grid items-start gap-4 lg:grid-cols-[auto_minmax(0,1fr)_320px]">
              <ToggleGroup
                type="single"
                aria-label={t('tools')}
                value={tool}
                onValueChange={(v: string) => v && setTool(v as EditorTool)}
                className="border-border bg-surface flex flex-row gap-1 rounded-2xl border p-1.5 lg:flex-col"
              >
                <ToggleGroupItem
                  value="select"
                  aria-label={t('toolSelect')}
                  title={t('toolSelect')}
                >
                  <MousePointerIcon size={16} aria-hidden />
                </ToggleGroupItem>
                <ToggleGroupItem
                  variant="accent"
                  value="desk"
                  aria-label={t('toolDesk')}
                  title={t('toolDesk')}
                >
                  <ArmchairIcon size={16} aria-hidden />
                </ToggleGroupItem>
                <ToggleGroupItem
                  variant="accent"
                  value="room"
                  aria-label={t('toolRoom')}
                  title={t('toolRoom')}
                >
                  <DoorOpenIcon size={16} aria-hidden />
                </ToggleGroupItem>
              </ToggleGroup>
              <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-3">
                {setup.isPending ? (
                  <Skeleton className="h-[480px] rounded-xl" />
                ) : (
                  <FloorEditor
                    width={floor.width}
                    height={floor.height}
                    spaces={spaces}
                    selected={chosen?.id ?? null}
                    tool={tool}
                    pending={pending}
                    onSelect={setSelected}
                    onPlace={place}
                    onChange={change}
                  />
                )}
                <p className="text-subtle px-1 text-xs">
                  {tool === 'select' ? t('hintSelect') : t('hintPlace')}
                </p>
              </section>
              <aside className="flex flex-col gap-4">
                {chosen ? (
                  <>
                    <SpaceForm
                      key={`${chosen.id}:${chosen.name}:${chosen.teamId ?? ''}`}
                      space={chosen}
                      floorId={floor.id}
                      teams={setup.data?.teams ?? []}
                      onRemoved={() => setSelected(null)}
                    />
                    <BlockCard key={`b:${chosen.id}`} space={chosen} today={today} />
                  </>
                ) : (
                  <p className="border-border text-subtle rounded-2xl border border-dashed p-5 text-sm">
                    {t('pickSpace')}
                  </p>
                )}
              </aside>
            </div>
          )}

          {dialog ? (
            <FloorDialog
              key={dialog}
              locationId={office.locationId}
              floor={dialog === 'edit' ? floor : null}
              open
              onClose={(id) => {
                setDialog(null);
                if (id) setFloorId(id);
              }}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
