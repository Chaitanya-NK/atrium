'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { AvatarStack, Badge } from '@kineticui/ui';
import { PersonAvatar, photoSrc } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { TEAM_FACES_SHOWN } from '../constants/teams.constants';
import type { TeamSummary } from '../schemas/teams.schema';

export function TeamCard({ team }: { team: TeamSummary }) {
  const t = useTranslations('teams');

  return (
    <Link
      href={ROUTES.team(team.id)}
      className="border-border bg-surface hover:bg-surface-raised flex w-full flex-col gap-4 rounded-2xl border p-5 transition-colors focus-visible:outline-2"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-display truncate text-lg font-semibold">{team.name}</p>
          <p className="text-subtle text-xs">{team.department}</p>
        </div>
        {team.outToday > 0 ? (
          <Badge variant="warning">{t('outToday', { count: team.outToday })}</Badge>
        ) : null}
      </div>

      {team.lead ? (
        <div className="flex items-center gap-2.5">
          <PersonAvatar
            id={team.lead.id}
            name={team.lead.name}
            photoVersion={team.lead.photoVersion}
            size="sm"
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{team.lead.name}</span>
            <span className="text-subtle block text-[11px]">{t('lead')}</span>
          </span>
        </div>
      ) : (
        <p className="text-subtle text-sm">{t('noLead')}</p>
      )}

      <div className="border-border mt-auto flex items-center gap-3 border-t pt-4">
        {team.faces.length > 0 ? (
          <AvatarStack
            size="sm"
            max={TEAM_FACES_SHOWN}
            avatars={team.faces.map((f) => ({
              src: photoSrc(f.id, f.photoVersion),
              alt: f.name,
              color: avatarColor(f.id),
            }))}
          />
        ) : null}
        <span className="text-muted text-sm">{t('people', { count: team.memberCount })}</span>
      </div>
    </Link>
  );
}
