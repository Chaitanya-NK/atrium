'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Button,
  EmptyState,
  Progress,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@kineticui/ui';
import { FileTextIcon, PlusIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { PolicyFormDialog, type PolicyFormTarget } from '../components/policy-form-dialog';
import { PolicyPanel } from '../components/policy-panel';
import { VersionDialog } from '../components/version-dialog';
import { useManagePolicies } from '../hooks/use-policies';
import { usePolicyDates } from '../hooks/use-policy-dates';
import type { AdminRow } from '../schemas/policies.schema';
import { percent } from '../utils/policies.utils';

/** HR: publish policies and versions, and see who still has to confirm. */
export function ManagePoliciesScreen() {
  const t = useTranslations('policies.manage');
  const tc = useTranslations('policies.categories');
  const dates = usePolicyDates();
  const list = useManagePolicies();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<PolicyFormTarget>(null);
  const [versionFor, setVersionFor] = useState<AdminRow | null>(null);

  const rows = list.data?.rows ?? [];
  const active = rows.filter((r) => !r.retired);
  const asking = active.filter((r) => r.needsAck);
  const waiting = asking.reduce((sum, r) => sum + (r.total - r.confirmed), 0);
  const open = asking.filter((r) => r.confirmed < r.total);
  const selected = rows.find((r) => r.id === selectedId) ?? rows[0] ?? null;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button asChild variant="outline">
          <Link href={ROUTES.policies}>{t('library')}</Link>
        </Button>
        <Button onClick={() => setForm('new')}>
          <PlusIcon size={16} aria-hidden /> {t('new')}
        </Button>
      </header>

      {list.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : list.isError ? (
        <EmptyState icon={<FileTextIcon />} title={t('errorTitle')} description={t('errorBody')} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<FileTextIcon />}
          title={t('emptyTitle')}
          description={t('emptyBody')}
          actions={
            <Button onClick={() => setForm('new')}>
              <PlusIcon size={16} aria-hidden /> {t('new')}
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat
              label={t('stats.policies')}
              value={active.length}
              hint={t('stats.policiesHint', { count: asking.length })}
            />
            <Stat
              label={t('stats.waiting')}
              value={waiting}
              hint={t('stats.waitingHint', { count: open.length })}
              tone={waiting > 0 ? 'text-warning' : undefined}
            />
            <Stat
              label={t('stats.complete')}
              value={asking.length - open.length}
              hint={t('stats.completeHint', { count: asking.length })}
              tone="text-success"
            />
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section className="border-border bg-surface overflow-hidden rounded-2xl border">
              <Table>
                <TableHead>
                  <TableRow className="text-subtle text-left text-xs">
                    <TableHeader className="px-4 py-3 font-medium">{t('table.policy')}</TableHeader>
                    <TableHeader className="px-3 py-3 font-medium">
                      {t('table.version')}
                    </TableHeader>
                    <TableHeader className="px-3 py-3 font-medium">
                      {t('table.confirmed')}
                    </TableHeader>
                    <TableHeader className="px-4 py-3 text-right font-medium">
                      {t('table.by')}
                    </TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow
                      key={r.id}
                      onClick={() => setSelectedId(r.id)}
                      aria-selected={selected?.id === r.id}
                      className={`cursor-pointer ${selected?.id === r.id ? 'bg-surface-raised' : ''} ${
                        r.retired ? 'opacity-60' : ''
                      }`}
                    >
                      <TableCell className="px-4 py-3">
                        <button
                          type="button"
                          className="flex flex-col text-left"
                          onClick={() => setSelectedId(r.id)}
                        >
                          <span className="font-medium">{r.title}</span>
                          <span className="text-subtle text-xs">
                            {r.retired ? `${tc(r.category)} · ${t('retired')}` : tc(r.category)}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell className="px-3 py-3 whitespace-nowrap">
                        <span className="flex flex-col">
                          <span className="font-mono">v{r.version}</span>
                          <span className="text-subtle text-xs">{dates.at(r.publishedAt)}</span>
                        </span>
                      </TableCell>
                      <TableCell className="w-[190px] px-3 py-3">
                        {r.needsAck && !r.retired ? (
                          <span className="flex items-center gap-2">
                            <Progress
                              size="sm"
                              value={percent(r.confirmed, r.total)}
                              aria-label={t('table.confirmedOf', {
                                done: r.confirmed,
                                total: r.total,
                              })}
                              className="flex-1"
                            />
                            <span className="text-muted font-mono text-xs whitespace-nowrap">
                              {r.confirmed} / {r.total}
                            </span>
                          </span>
                        ) : (
                          <span className="text-subtle text-sm">{t('table.reference')}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted px-4 py-3 text-right text-sm whitespace-nowrap">
                        {r.confirmBy && r.needsAck && !r.retired && r.confirmed < r.total
                          ? dates.day(r.confirmBy)
                          : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </section>
            {selected ? (
              <PolicyPanel
                row={selected}
                onNewVersion={() => setVersionFor(selected)}
                onEdit={() => setForm(selected)}
              />
            ) : null}
          </div>
        </>
      )}

      <PolicyFormDialog target={form} onClose={() => setForm(null)} />
      <VersionDialog row={versionFor} onClose={() => setVersionFor(null)} />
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
