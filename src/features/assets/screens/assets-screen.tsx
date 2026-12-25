'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  Chip,
  ChipGroup,
  EmptyState,
  SearchInput,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@kineticui/ui';
import { LaptopIcon, PlusIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { AssetFormDialog } from '../components/asset-form-dialog';
import { AssetStatusBadge } from '../components/asset-badges';
import type { AssetRef } from '../components/asset-ref';
import { AssignDialog } from '../components/assign-dialog';
import { LeavingPanel } from '../components/leaving-panel';
import { RequestsPanel } from '../components/requests-panel';
import { TakeBackDialog } from '../components/take-back-dialog';
import { KIND_ORDER } from '../constants/assets.constants';
import {
  AssetKind,
  AssetRequestStatus,
  AssetsTab,
  AssetStatus,
  WarrantyState,
} from '../enums/assets.enums';
import { useAssetRequests, useAssets, useLeavers } from '../hooks/use-assets';
import { leaverProgress } from '../utils/leaving.utils';
import type { AssetSummary } from '../schemas/assets.schema';
import { assetTotals, kindCounts, matchesSearch, warrantyState } from '../utils/assets.utils';

const ALL = 'all';
const TabParamSchema = z.enum(AssetsTab).catch(AssetsTab.All);

const toRef = (a: AssetSummary): AssetRef => ({
  id: a.id,
  tag: a.tag,
  name: a.name,
  holderName: a.holder?.name ?? null,
  assignedOn: a.assignedOn,
});

/** IT's list of every asset (HR and the CEO see it too; a manager sees their team's). */
export function AssetsScreen({ today }: { today: string }) {
  const t = useTranslations('assets.list');
  const tk = useTranslations('assets.kind');
  const ts = useTranslations('assets.status');
  const format = useFormatter();
  const list = useAssets();
  const params = useSearchParams();
  const [tab, setTab] = useState(TabParamSchema.parse(params.get('tab')));
  const canManage = list.data?.canManage ?? false;
  const seesAll = list.data?.seesAll ?? false;
  const requests = useAssetRequests(canManage);
  const leavers = useLeavers(seesAll);
  const waiting =
    requests.data?.requests.filter((r) => r.status === AssetRequestStatus.Waiting).length ?? 0;
  const toCollect = (leavers.data?.leavers ?? []).filter(
    (l) => leaverProgress(l.items).open > 0,
  ).length;
  // A manager has only the list; anyone else lands on the list if their tab isn't theirs.
  const shownTab =
    (tab === AssetsTab.Requests && !canManage) || (tab === AssetsTab.Leaving && !seesAll)
      ? AssetsTab.All
      : tab;
  const chooseTab = (next: AssetsTab) => {
    setTab(next);
    window.history.replaceState(null, '', next === AssetsTab.All ? '?' : `?tab=${next}`);
  };
  const [kind, setKind] = useState<AssetKind | typeof ALL>(ALL);
  const [status, setStatus] = useState<string>(ALL);
  const [office, setOffice] = useState<string>(ALL);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [assigning, setAssigning] = useState<AssetRef | null>(null);
  const [takingBack, setTakingBack] = useState<AssetRef | null>(null);

  const data = list.data;
  const assets = useMemo(() => data?.assets ?? [], [data]);
  const totals = useMemo(() => assetTotals(assets, today), [assets, today]);
  const counts = useMemo(() => kindCounts(assets), [assets]);
  const offices = useMemo(
    () => [...new Set(assets.map((a) => a.location).filter((l): l is string => Boolean(l)))].sort(),
    [assets],
  );
  const shown = assets.filter(
    (a) =>
      (kind === ALL || a.kind === kind) &&
      (status === ALL || a.status === status) &&
      (office === ALL || a.location === office) &&
      matchesSearch(a, search),
  );

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: DATE_ONLY_TIME_ZONE,
    });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{data?.canManage ? t('subtitle') : t('subtitleView')}</p>
        </div>
        {data?.canManage ? (
          <Button onClick={() => setAdding(true)}>
            <PlusIcon size={16} aria-hidden /> {t('add')}
          </Button>
        ) : null}
      </header>

      {list.isPending ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-96 rounded-2xl" />
        </>
      ) : list.isError || !data ? (
        <EmptyState icon={<LaptopIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : assets.length === 0 ? (
        <EmptyState
          icon={<LaptopIcon />}
          title={t('emptyTitle')}
          description={data.canManage ? t('emptyBody') : t('emptyBodyView')}
        />
      ) : (
        <>
          {seesAll ? (
            <Tabs
              defaultValue={AssetsTab.All}
              value={shownTab}
              onValueChange={(v) => chooseTab(v as AssetsTab)}
              variant="pill"
            >
              <TabsList aria-label={t('tabsLabel')}>
                <TabsTrigger value={AssetsTab.All}>{t('tabs.all')}</TabsTrigger>
                {canManage ? (
                  <TabsTrigger value={AssetsTab.Requests}>
                    {t('tabs.requests')}
                    {waiting > 0 ? <span className="text-accent ml-1.5">{waiting}</span> : null}
                  </TabsTrigger>
                ) : null}
                <TabsTrigger value={AssetsTab.Leaving}>
                  {t('tabs.leaving')}
                  {toCollect > 0 ? <span className="text-warning ml-1.5">{toCollect}</span> : null}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          ) : null}
          {shownTab === AssetsTab.Requests ? (
            <RequestsPanel assets={assets} />
          ) : shownTab === AssetsTab.Leaving ? (
            <LeavingPanel canManage={canManage} today={today} />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Stat
                  label={t('stats.inUse')}
                  value={totals.inUse}
                  hint={t('stats.inUseHint', { count: totals.people })}
                />
                <Stat
                  label={t('stats.inStock')}
                  value={totals.inStock}
                  hint={t('stats.inStockHint')}
                  tone="text-info"
                />
                <Stat
                  label={t('stats.inRepair')}
                  value={totals.inRepair}
                  hint={t('stats.inRepairHint')}
                  tone={totals.inRepair > 0 ? 'text-warning' : undefined}
                />
                <Stat
                  label={t('stats.warranty')}
                  value={totals.warrantySoon}
                  hint={t('stats.warrantyHint')}
                  tone={totals.warrantySoon > 0 ? 'text-warning' : undefined}
                />
              </div>

              <ChipGroup
                aria-label={t('kindLabel')}
                value={[kind]}
                onValueChange={([next]) => next && setKind(next as AssetKind | typeof ALL)}
                allowDeselect={false}
              >
                <Chip value={ALL} size="sm">
                  {t('allKinds')}
                  <span className="opacity-70">{assets.length}</span>
                </Chip>
                {KIND_ORDER.filter((k) => counts[k] > 0).map((k) => (
                  <Chip key={k} value={k} size="sm">
                    {tk(`plural.${k}`)}
                    <span className="opacity-70">{counts[k]}</span>
                  </Chip>
                ))}
              </ChipGroup>

              <div className="flex flex-wrap items-center gap-3">
                <SearchInput
                  aria-label={t('search')}
                  placeholder={t('search')}
                  value={search}
                  onValueChange={setSearch}
                  className="min-w-[260px] flex-1"
                  meta={search ? t('results', { count: shown.length }) : undefined}
                />
                <Select
                  aria-label={t('statusLabel')}
                  size="sm"
                  className="w-44"
                  value={status}
                  onValueChange={setStatus}
                  options={[
                    { value: ALL, label: t('allStatuses') },
                    ...Object.values(AssetStatus).map((s) => ({ value: s, label: ts(s) })),
                  ]}
                />
                {offices.length > 1 ? (
                  <Select
                    aria-label={t('officeLabel')}
                    size="sm"
                    className="w-44"
                    value={office}
                    onValueChange={setOffice}
                    options={[
                      { value: ALL, label: t('allOffices') },
                      ...offices.map((o) => ({ value: o, label: o })),
                    ]}
                  />
                ) : null}
              </div>

              {shown.length === 0 ? (
                <EmptyState
                  icon={<LaptopIcon />}
                  title={t('noneTitle')}
                  description={t('noneBody')}
                />
              ) : (
                <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
                  <Table className="min-w-[960px]">
                    <TableHead>
                      <TableRow className="text-subtle text-left text-xs">
                        <TableHeader className="px-5 py-3 font-medium">
                          {t('columns.asset')}
                        </TableHeader>
                        <TableHeader className="px-3 py-3 font-medium">
                          {t('columns.tag')}
                        </TableHeader>
                        <TableHeader className="px-3 py-3 font-medium">
                          {t('columns.status')}
                        </TableHeader>
                        <TableHeader className="px-3 py-3 font-medium">
                          {t('columns.with')}
                        </TableHeader>
                        <TableHeader className="px-3 py-3 font-medium">
                          {t('columns.office')}
                        </TableHeader>
                        <TableHeader className="px-3 py-3 font-medium">
                          {t('columns.warranty')}
                        </TableHeader>
                        <TableHeader className="px-5 py-3">
                          <span className="sr-only">{t('columns.action')}</span>
                        </TableHeader>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {shown.map((a) => {
                        const warranty = warrantyState(a.warrantyUntil, today);
                        return (
                          <TableRow key={a.id}>
                            <TableCell className="px-5 py-3">
                              <Link
                                href={ROUTES.asset(a.id)}
                                className="flex flex-col rounded-lg hover:underline focus-visible:outline-2"
                              >
                                <span className="font-medium">{a.name}</span>
                                <span className="text-subtle text-xs">{tk(a.kind)}</span>
                              </Link>
                            </TableCell>
                            <TableCell className="px-3 py-3">
                              <span className="flex flex-col">
                                <span className="text-accent font-mono text-xs font-semibold">
                                  {a.tag}
                                </span>
                                {a.serial ? (
                                  <span className="text-subtle font-mono text-[11px]">
                                    {a.serial}
                                  </span>
                                ) : null}
                              </span>
                            </TableCell>
                            <TableCell className="px-3 py-3">
                              <AssetStatusBadge status={a.status} />
                            </TableCell>
                            <TableCell className="px-3 py-3">
                              {a.holder ? (
                                <Link
                                  href={ROUTES.person(a.holder.id)}
                                  className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2"
                                >
                                  <PersonAvatar
                                    id={a.holder.id}
                                    name={a.holder.name}
                                    photoVersion={a.holder.photoVersion}
                                    size="sm"
                                  />
                                  <span className="flex flex-col">
                                    <span className="text-sm">{a.holder.name}</span>
                                    {a.assignedOn ? (
                                      <span className="text-subtle text-xs">
                                        {t('since', { date: day(a.assignedOn) })}
                                      </span>
                                    ) : null}
                                  </span>
                                </Link>
                              ) : (
                                <span className="text-subtle">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-muted px-3 py-3">
                              {a.location ?? '—'}
                            </TableCell>
                            <TableCell className="px-3 py-3">
                              {a.warrantyUntil ? (
                                <span className="flex flex-col">
                                  <span className="text-sm">{day(a.warrantyUntil)}</span>
                                  {warranty === WarrantyState.Ended ? (
                                    <span className="text-subtle text-xs">
                                      {t('warrantyEnded')}
                                    </span>
                                  ) : warranty === WarrantyState.EndsSoon ? (
                                    <span className="text-warning text-xs">
                                      {t('warrantySoon')}
                                    </span>
                                  ) : null}
                                </span>
                              ) : (
                                <span className="text-subtle">—</span>
                              )}
                            </TableCell>
                            <TableCell className="px-5 py-3 text-right">
                              {data.canManage && a.status === AssetStatus.InUse ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setTakingBack(toRef(a))}
                                >
                                  {t('takeBack')}
                                </Button>
                              ) : data.canManage && a.status === AssetStatus.InStock ? (
                                <Button size="sm" onClick={() => setAssigning(toRef(a))}>
                                  {t('assign')}
                                </Button>
                              ) : (
                                <Button variant="ghost" size="sm" asChild>
                                  <Link href={ROUTES.asset(a.id)}>{t('open')}</Link>
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </>
          )}
        </>
      )}

      {data?.canManage ? (
        <>
          <AssetFormDialog
            key={adding ? 'add-open' : 'add-closed'}
            asset={null}
            today={today}
            open={adding}
            onOpenChange={setAdding}
          />
          <AssignDialog
            key={`assign-${assigning?.id ?? 'closed'}`}
            asset={assigning}
            today={today}
            onClose={() => setAssigning(null)}
          />
          <TakeBackDialog
            key={`take-${takingBack?.id ?? 'closed'}`}
            asset={takingBack}
            today={today}
            onClose={() => setTakingBack(null)}
          />
        </>
      ) : null}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  tone?: string;
}) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-4">
      <span className="text-subtle text-xs">{label}</span>
      <span className={`font-display text-2xl font-semibold ${tone ?? ''}`}>{value}</span>
      <span className="text-subtle text-xs">{hint}</span>
    </div>
  );
}
