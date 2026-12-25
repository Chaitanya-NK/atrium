'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button, EmptyState, Skeleton } from '@kineticui/ui';
import { PrinterIcon, UserIcon } from '@kineticui/icons';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { LeaverItemState } from '../enums/assets.enums';
import { useHandover } from '../hooks/use-assets';

/**
 * A printable sheet of everything someone has from IT, and what came back, with lines for both
 * of you to sign. It always prints as black on white.
 */
export function HandoverScreen({ employeeId, today }: { employeeId: string; today: string }) {
  const t = useTranslations('assets.handover');
  const tk = useTranslations('assets.kind');
  const tc = useTranslations('assets.leaving.condition');
  const format = useFormatter();
  const sheet = useHandover(employeeId);

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  if (sheet.isPending) return <Skeleton className="m-8 h-[600px] rounded-2xl" />;
  if (sheet.isError) {
    return (
      <div className="p-8">
        <EmptyState icon={<UserIcon />} title={t('errorTitle')} description={t('errorBody')} />
      </div>
    );
  }
  const s = sheet.data;
  const rows = s.items;

  return (
    <div className="flex min-h-dvh flex-col items-center gap-4 py-8 print:block print:py-0">
      <div className="flex w-[794px] max-w-full justify-end print:hidden">
        <Button onClick={() => window.print()}>
          <PrinterIcon size={16} aria-hidden /> {t('print')}
        </Button>
      </div>
      <article className="w-[794px] max-w-full rounded-xl bg-white p-12 text-zinc-900 shadow-lg print:w-full print:rounded-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between border-b border-zinc-300 pb-5">
          <div>
            <p className="text-xs font-semibold tracking-widest text-zinc-500 uppercase">
              {t('eyebrow')}
            </p>
            <h1 className="mt-1 text-2xl font-semibold">{t('title')}</h1>
          </div>
          <p className="text-sm text-zinc-500">{t('printedOn', { date: day(today) })}</p>
        </header>

        <dl className="grid grid-cols-2 gap-x-8 gap-y-2 py-5 text-sm">
          <Row label={t('name')} value={`${s.name} (${s.empCode})`} />
          <Row label={t('job')} value={[s.title, s.department].filter(Boolean).join(' · ')} />
          <Row label={t('office')} value={s.location ?? '—'} />
          <Row label={t('lastDay')} value={s.lastWorkingDay ? day(s.lastWorkingDay) : '—'} />
        </dl>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-zinc-300 text-left text-xs text-zinc-500">
              <th className="py-2 pr-3 font-medium">{t('tag')}</th>
              <th className="py-2 pr-3 font-medium">{t('item')}</th>
              <th className="py-2 pr-3 font-medium">{t('serial')}</th>
              <th className="py-2 pr-3 font-medium">{t('returned')}</th>
              <th className="py-2 font-medium">{t('condition')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-4 text-zinc-500">
                  {t('nothing')}
                </td>
              </tr>
            ) : (
              rows.map((item) => (
                <tr key={item.assetId} className="border-b border-zinc-200 align-top">
                  <td className="py-3 pr-3 font-mono text-xs">{item.tag}</td>
                  <td className="py-3 pr-3">
                    {item.name}
                    <span className="block text-xs text-zinc-500">{tk(item.kind)}</span>
                  </td>
                  <td className="py-3 pr-3 font-mono text-xs">{item.serial ?? '—'}</td>
                  <td className="py-3 pr-3">
                    {item.state === LeaverItemState.WithThem ? (
                      <span
                        className="inline-block h-4 w-4 border border-zinc-500"
                        aria-label={t('notYet')}
                      />
                    ) : item.state === LeaverItemState.NotReturned ? (
                      t('notReturned')
                    ) : item.on ? (
                      day(item.on)
                    ) : (
                      '✓'
                    )}
                  </td>
                  <td className="py-3">
                    {item.condition && item.state === LeaverItemState.Collected ? (
                      tc(item.condition)
                    ) : item.state === LeaverItemState.WithThem ? (
                      <span className="inline-block w-32 border-b border-zinc-400">&nbsp;</span>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <p className="mt-6 text-sm text-zinc-600">{t('statement', { name: s.name })}</p>

        <div className="mt-12 grid grid-cols-2 gap-12 text-sm">
          <Signature label={t('signEmployee', { name: s.name })} date={t('date')} />
          <Signature label={t('signIt')} date={t('date')} />
        </div>
      </article>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-28 shrink-0 text-zinc-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function Signature({ label, date }: { label: string; date: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="border-b border-zinc-500 pb-10" />
      <div className="flex justify-between text-zinc-600">
        <span>{label}</span>
        <span>{date} ____________</span>
      </div>
    </div>
  );
}
