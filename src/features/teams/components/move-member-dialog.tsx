'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Radio,
  RadioGroup,
  toast,
} from '@kineticui/ui';
import { useSetMembers } from '../hooks/use-teams';
import type { TeamDetail, TeamMember } from '../schemas/teams.schema';

/** RadioGroup can't hold an empty value, so "no team" has a name of its own. */
const NO_TEAM = 'none';

interface MoveMemberDialogProps {
  team: TeamDetail;
  /** null: closed. */
  member: TeamMember | null;
  onClose: () => void;
}

/** Moves one person to another team, or out of teams. Their manager and leave don't change. */
export function MoveMemberDialog({ team, member, onClose }: MoveMemberDialogProps) {
  const t = useTranslations('teams.move');
  const setMembers = useSetMembers();
  const [target, setTarget] = useState('');

  function close() {
    setTarget('');
    onClose();
  }

  async function handleMove() {
    if (!member || !target) return;
    const teamId = target === NO_TEAM ? '' : target;
    const result = await setMembers.mutateAsync({ teamId, employeeIds: [member.id] });
    if (!result.ok) {
      toast.error(t('failed'));
      return;
    }
    const name = team.otherTeams.find((o) => o.id === teamId)?.name;
    toast.success(
      name ? t('moved', { name: member.name, team: name }) : t('removed', { name: member.name }),
    );
    close();
  }

  return (
    <Dialog open={member !== null} onOpenChange={(open) => (open ? null : close())}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('title', { name: member?.name ?? '' })}</DialogTitle>
          <DialogDescription>
            {member?.isLead
              ? t('subtitleLead', { team: team.name })
              : t('subtitle', { team: team.name })}
          </DialogDescription>
        </DialogHeader>
        <RadioGroup value={target} onValueChange={setTarget} aria-label={t('to')}>
          {team.otherTeams.map((o) => (
            <Radio key={o.id} value={o.id} label={o.name} description={o.department} />
          ))}
          <Radio value={NO_TEAM} label={t('noTeam')} description={t('noTeamHint')} />
        </RadioGroup>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={close}>
            {t('cancel')}
          </Button>
          <Button onClick={handleMove} disabled={!target} loading={setMembers.isPending}>
            {t('submit')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
