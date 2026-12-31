'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, DatePicker, Field, Input, toast } from '@kineticui/ui';
import { BanIcon, XIcon } from '@kineticui/icons';
import {
  addDaysToDateOnly,
  DATE_ONLY_TIME_ZONE,
  fromDateOnly,
  parseDateOnly,
  toDateOnly,
} from '@/shared/utils/date.utils';
import { useAddBlock, useBlockPreview, useRemoveBlock } from '../hooks/use-booking';
import type { SetupSpace } from '../schemas/booking.schema';

interface BlockCardProps {
  space: SetupSpace;
  today: string;
}

/** Taking a desk or room out of use for some days, and the blocks already on it. */
export function BlockCard({ space, today }: BlockCardProps) {
  const t = useTranslations('booking.setup');
  const tb = useTranslations('booking');
  const format = useFormatter();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(addDaysToDateOnly(today, 6));
  const [reason, setReason] = useState('');
  const preview = useBlockPreview(space.id, from, to);
  const add = useAddBlock();
  const remove = useRemoveBlock();
  const label = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const affected = preview.data?.affected ?? 0;
  const errorOf = (code: string) => {
    const key = `errors.${code}` as Parameters<typeof tb>[0];
    return tb.has(key) ? tb(key) : tb('errors.failed');
  };

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <h3 className="font-display text-base font-semibold">{t('blockTitle')}</h3>
      {space.blocks.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {space.blocks.map((b) => (
            <li
              key={b.id}
              className="bg-surface-raised flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
            >
              <span className="flex-1">
                {b.from === b.to ? label(b.from) : `${label(b.from)} – ${label(b.to)}`}
                {b.reason ? <span className="text-subtle"> · {b.reason}</span> : null}
              </span>
              <Button
                size="sm"
                variant="ghost"
                aria-label={t('unblock')}
                disabled={remove.isPending}
                onClick={async () => {
                  const r = await remove.mutateAsync(b.id);
                  if (r.ok) toast.success(t('unblocked'));
                  else toast.error(errorOf(r.code));
                }}
              >
                <XIcon size={14} aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid grid-cols-2 gap-2.5">
        <Field label={t('from')}>
          <DatePicker
            aria-label={t('from')}
            value={fromDateOnly(from)}
            onValueChange={(d) => {
              const v = toDateOnly(d);
              setFrom(v);
              if (to < v) setTo(v);
            }}
            disabled={(d) => toDateOnly(d) < today || toDateOnly(d) > addDaysToDateOnly(today, 365)}
          />
        </Field>
        <Field label={t('to')}>
          <DatePicker
            aria-label={t('to')}
            value={fromDateOnly(to)}
            onValueChange={(d) => setTo(toDateOnly(d))}
            disabled={(d) => toDateOnly(d) < from || toDateOnly(d) > addDaysToDateOnly(today, 365)}
          />
        </Field>
      </div>
      <Field label={t('why')} htmlFor="block-why">
        <Input
          id="block-why"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={200}
          placeholder={t('whyPlaceholder')}
        />
      </Field>
      <p className="text-subtle text-xs">
        {affected > 0 ? t('blockAffects', { count: affected }) : t('blockNone')}
      </p>
      <Button
        variant="outline"
        disabled={add.isPending}
        onClick={async () => {
          const r = await add.mutateAsync({ spaceId: space.id, from, to, reason });
          if (!r.ok) {
            toast.error(errorOf(r.code));
            return;
          }
          setReason('');
          toast.success(
            t('blocked', { name: space.name }),
            r.data.cancelled > 0
              ? { description: t('cancelledFor', { count: r.data.cancelled }) }
              : undefined,
          );
        }}
      >
        <BanIcon size={14} aria-hidden /> {space.kind === 'desk' ? t('blockDesk') : t('blockRoom')}
      </Button>
    </section>
  );
}
