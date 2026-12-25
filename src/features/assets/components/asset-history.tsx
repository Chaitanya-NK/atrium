'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Timeline, type TimelineItem } from '@kineticui/ui';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { AssetEventKind } from '../enums/assets.enums';
import type { AssetChanges, AssetEvent } from '../schemas/assets.schema';

const TONE: Record<AssetEventKind, TimelineItem['tone']> = {
  [AssetEventKind.Added]: 'default',
  [AssetEventKind.Assigned]: 'accent',
  [AssetEventKind.Returned]: 'success',
  [AssetEventKind.SentToRepair]: 'warning',
  [AssetEventKind.BackFromRepair]: 'success',
  [AssetEventKind.Retired]: 'default',
  [AssetEventKind.Lost]: 'danger',
  [AssetEventKind.Found]: 'success',
  [AssetEventKind.Updated]: 'default',
};

/** Fields the history can name. Anything else shows by its own key. */
const FIELDS = [
  'tag',
  'kind',
  'name',
  'serial',
  'specs',
  'location',
  'purchased_on',
  'cost',
  'warranty_until',
  'notes',
] as const;

/** Everything that happened to an asset, newest first. */
export function AssetHistory({ events }: { events: readonly AssetEvent[] }) {
  const t = useTranslations('assets.history');
  const format = useFormatter();
  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  const changeLine = (changes: AssetChanges) =>
    Object.entries(changes)
      .map(([field, [before, after]]) => {
        const label = (FIELDS as readonly string[]).includes(field)
          ? t(`fields.${field as (typeof FIELDS)[number]}`)
          : field;
        // Notes, and cost for people who can't see it, carry no values: just say they changed.
        if (before === null && after === null) return label;
        const shown = (v: unknown) => (v === null || v === '' ? t('empty') : String(v));
        return t('changedFromTo', { field: label, before: shown(before), after: shown(after) });
      })
      .join(' · ');

  const items: TimelineItem[] = [...events].reverse().map((e) => {
    const name = e.person?.name ?? '';
    const by = e.actorName ? t('by', { name: e.actorName }) : null;
    const details = [
      by,
      e.condition ? t(`condition.${e.condition}`) : null,
      e.kind === AssetEventKind.Updated && e.changes ? changeLine(e.changes) : null,
      e.note,
    ].filter(Boolean);
    return {
      title: t(`events.${e.kind}`, { name }),
      description: details.join(' · ') || undefined,
      time: day(e.happenedOn),
      tone: TONE[e.kind],
    };
  });

  if (items.length === 0) return <p className="text-muted text-sm">{t('none')}</p>;
  return <Timeline items={items} />;
}
