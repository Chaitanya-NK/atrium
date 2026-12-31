'use client';

import { useTranslations } from 'next-intl';
import { Chip, ChipGroup, SegmentedControl } from '@kineticui/ui';
import { AUDIENCE_KINDS, type AudienceKind } from '../constants/announcements.constants';
import { useAudienceOptions, useReach } from '../hooks/use-announcements';
import { encodeGroups } from '../utils/announcements.utils';

const EVERYONE = 'everyone';
const GROUPS = 'groups';

export interface AudienceGroup {
  kind: AudienceKind;
  id: string;
}

interface AudiencePickerProps {
  all: boolean;
  onAllChange: (all: boolean) => void;
  value: readonly AudienceGroup[];
  onChange: (next: AudienceGroup[]) => void;
  /** After it has gone out, who it was for can't change. */
  locked?: boolean;
  /** Groups with fewer people than this can't be picked (anonymous surveys). */
  minPeople?: number;
}

/** Everyone, or chosen departments, offices and teams, with how many people that reaches. */
export function AudiencePicker({
  all,
  onAllChange,
  value,
  onChange,
  locked,
  minPeople = 0,
}: AudiencePickerProps) {
  const tf = useTranslations('announcements.form');
  const options = useAudienceOptions(true);
  const reach = useReach(encodeGroups(all ? [] : value));
  const picked = new Set(value.map((g) => `${g.kind}:${g.id}`));

  return (
    <div className="flex flex-col gap-3">
      {locked ? (
        <span className="text-muted text-sm">{all ? tf('everyone') : tf('chooseGroups')}</span>
      ) : (
        <SegmentedControl
          aria-label={tf('audience')}
          defaultValue={EVERYONE}
          value={all ? EVERYONE : GROUPS}
          onValueChange={(next) => onAllChange(next === EVERYONE)}
          options={[
            { value: EVERYONE, label: tf('everyone') },
            { value: GROUPS, label: tf('chooseGroups') },
          ]}
          className="self-start whitespace-nowrap"
        />
      )}
      {!all
        ? AUDIENCE_KINDS.map((kind) => (
            <div key={kind} className="flex flex-col gap-1.5">
              <span className="text-subtle text-xs">{tf(`kinds.${kind}`)}</span>
              <ChipGroup
                aria-label={tf(`kinds.${kind}`)}
                value={[...picked].filter((p) => p.startsWith(`${kind}:`))}
                onValueChange={(values) =>
                  onChange([
                    ...value.filter((g) => g.kind !== kind),
                    ...values.map((x) => ({ kind, id: x.split(':')[1] ?? '' })),
                  ])
                }
                className="flex-wrap"
              >
                {(options.data?.options ?? [])
                  .filter((o) => o.kind === kind)
                  .map((o) => (
                    <Chip
                      key={o.id}
                      value={`${kind}:${o.id}`}
                      size="sm"
                      disabled={locked || o.people < minPeople}
                    >
                      {o.name} · {o.people}
                    </Chip>
                  ))}
              </ChipGroup>
            </div>
          ))
        : null}
      <span className="text-subtle text-xs">{tf('reach', { count: reach.data?.people ?? 0 })}</span>
    </div>
  );
}
