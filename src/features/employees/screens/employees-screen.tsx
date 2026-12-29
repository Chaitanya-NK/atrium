'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  Chip,
  ChipGroup,
  EmptyState,
  Input,
  Select,
  SkeletonTable,
  toast,
} from '@kineticui/ui';
import { BriefcaseIcon, FileTextIcon, SearchIcon, UserPlusIcon } from '@kineticui/icons';
import { useDebouncedValue } from '@/shared/hooks/use-debounced-value';
import { SEARCH_DEBOUNCE_MS } from '@/shared/constants/app.constants';
import { INVITE_TTL_DAYS } from '@/shared/constants/auth.constants';
import { ROUTES } from '@/shared/constants/routes';
import { EmployeeTable } from '../components/employee-table';
import { EMPLOYEE_STAGES } from '../constants/employees.constants';
import { EmployeeStage } from '../enums/employees.enums';
import { useEmployeeFormOptions, useEmployees, useSendInvite } from '../hooks/use-employees';
import type { Employee } from '../schemas/employees.schema';

/** Select can't hold an empty value, so "no filter" has a name of its own. */
const ALL = 'all';

/** ?tab=invited opens that tab, e.g. right after adding someone. Anything else: Active. */
const TabParamSchema = z.enum(EmployeeStage).catch(EmployeeStage.Active);

export function EmployeesScreen({ now }: { now: string }) {
  const t = useTranslations('employees');
  // The tab lives in the URL, so reload, back and "added → Invited" all land on the right one.
  const stage = TabParamSchema.parse(useSearchParams().get('tab'));
  const setStage = (next: EmployeeStage) =>
    window.history.replaceState(null, '', `?${new URLSearchParams({ tab: next })}`);
  // Moves forward after a send, so a link sent seconds ago reads "now", not "in 5 seconds".
  const [nowMs, setNowMs] = useState(() => new Date(now).getTime());
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState(ALL);
  const [locationId, setLocationId] = useState(ALL);
  const debounced = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);

  const filtered = debounced !== '' || departmentId !== ALL || locationId !== ALL;
  const list = useEmployees({
    stage,
    search: debounced,
    departmentId: departmentId === ALL ? '' : departmentId,
    locationId: locationId === ALL ? '' : locationId,
  });
  const options = useEmployeeFormOptions();
  const sendInvite = useSendInvite();

  async function handleSendInvite(person: Employee) {
    const result = await sendInvite.mutateAsync({ employeeId: person.employeeId });
    setNowMs(Date.now());
    if (!result.ok) {
      toast.error(t(`errors.${result.code}`, { name: person.name }));
    } else if (result.data.emailed) {
      toast.success(t('inviteSent', { name: person.name }));
    } else {
      toast.warning(t('inviteEmailFailed', { name: person.name }));
    }
  }

  const filterOptions = (all: string, items: { id: string; name: string }[] | undefined) => [
    { value: ALL, label: all },
    ...(items ?? []).map((item) => ({ value: item.id, label: item.name })),
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        <Button asChild variant="outline">
          <Link href={ROUTES.letterTemplates}>
            <FileTextIcon size={16} aria-hidden /> {t('letterTemplates')}
          </Link>
        </Button>
        <Button asChild>
          <Link href={ROUTES.addEmployee}>
            <UserPlusIcon size={16} aria-hidden /> {t('add')}
          </Link>
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <ChipGroup
          aria-label={t('stagesLabel')}
          value={[stage]}
          onValueChange={([next]) => next && setStage(next as EmployeeStage)}
          allowDeselect={false}
        >
          {EMPLOYEE_STAGES.map((s) => (
            <Chip key={s} value={s} size="sm">
              {t(`stages.${s}`)}
              <span className="tabular-nums opacity-70">{list.data?.counts[s] ?? '·'}</span>
            </Chip>
          ))}
        </ChipGroup>

        <Input
          leading={<SearchIcon />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('search')}
          aria-label={t('search')}
          wrapperClassName="ml-auto w-full max-w-72"
        />
        <Select
          aria-label={t('department')}
          options={filterOptions(t('allDepartments'), options.data?.departments)}
          value={departmentId}
          onValueChange={setDepartmentId}
          className="w-44"
        />
        <Select
          aria-label={t('office')}
          options={filterOptions(t('allOffices'), options.data?.locations)}
          value={locationId}
          onValueChange={setLocationId}
          className="w-40"
        />
      </div>

      {list.isPending ? (
        <SkeletonTable />
      ) : list.isError ? (
        <EmptyState
          icon={<BriefcaseIcon />}
          title={t('errorTitle')}
          description={t('errorDescription')}
        />
      ) : list.data.rows.length === 0 ? (
        <p className="border-border text-muted rounded-2xl border border-dashed px-5 py-10 text-center text-sm">
          {filtered ? t('noMatches') : t(`empty.${stage}`)}
        </p>
      ) : (
        <EmployeeTable
          stage={stage}
          rows={list.data.rows}
          now={new Date(nowMs)}
          sendingId={sendInvite.isPending ? (sendInvite.variables?.employeeId ?? null) : null}
          onSendInvite={(person) => void handleSendInvite(person)}
        />
      )}

      <p className="text-subtle text-xs">{t(`footnotes.${stage}`, { days: INVITE_TTL_DAYS })}</p>
    </div>
  );
}
