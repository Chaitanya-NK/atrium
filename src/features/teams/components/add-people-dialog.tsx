'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Skeleton,
  toast,
} from '@kineticui/ui';
import { SearchIcon } from '@kineticui/icons';
import { useSetMembers, useTeamCandidates } from '../hooks/use-teams';
import type { TeamDetail } from '../schemas/teams.schema';

interface AddPeopleDialogProps {
  team: TeamDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Pick people from anywhere. Someone in another team moves here; their manager stays. */
export function AddPeopleDialog({ team, open, onOpenChange }: AddPeopleDialogProps) {
  const t = useTranslations('teams.add');
  const candidates = useTeamCandidates(open);
  const setMembers = useSetMembers();
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());

  const people = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (candidates.data?.people ?? []).filter(
      (p) =>
        p.teamId !== team.id &&
        (q === '' || p.name.toLowerCase().includes(q) || p.title.toLowerCase().includes(q)),
    );
  }, [candidates.data, search, team.id]);

  function handleOpenChange(next: boolean) {
    if (!next) {
      setSearch('');
      setPicked(new Set());
    }
    onOpenChange(next);
  }

  function toggle(id: string, on: boolean) {
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleAdd() {
    const result = await setMembers.mutateAsync({ teamId: team.id, employeeIds: [...picked] });
    if (!result.ok) {
      toast.error(t('failed'));
      return;
    }
    toast.success(t('added', { count: result.data.moved, team: team.name }));
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('title', { team: team.name })}</DialogTitle>
          <DialogDescription>{t('subtitle')}</DialogDescription>
        </DialogHeader>

        <Input
          leading={<SearchIcon />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('search')}
          aria-label={t('search')}
        />

        {candidates.isPending ? (
          <Skeleton className="h-64 rounded-xl" />
        ) : people.length === 0 ? (
          <p className="text-subtle py-8 text-center text-sm">{t('nobody')}</p>
        ) : (
          <ul className="border-border max-h-72 overflow-y-auto rounded-xl border">
            {people.map((p) => (
              <li
                key={p.id}
                className="border-border flex items-center gap-3 border-t px-4 py-2.5 first:border-t-0"
              >
                <Checkbox
                  checked={picked.has(p.id)}
                  onCheckedChange={(on) => toggle(p.id, on === true)}
                  label={
                    <span className="flex flex-col">
                      <span className="text-sm">{p.name}</span>
                      <span className="text-subtle text-xs">{p.title}</span>
                    </span>
                  }
                  className="flex-1"
                />
                <Badge variant={p.teamName ? 'info' : 'neutral'}>
                  {p.teamName ? t('fromTeam', { team: p.teamName }) : t('noTeam')}
                </Badge>
              </li>
            ))}
          </ul>
        )}

        <p className="text-subtle text-xs">{t('hint')}</p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => handleOpenChange(false)}>
            {t('cancel')}
          </Button>
          <Button onClick={handleAdd} disabled={picked.size === 0} loading={setMembers.isPending}>
            {t('submit', { count: picked.size })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
