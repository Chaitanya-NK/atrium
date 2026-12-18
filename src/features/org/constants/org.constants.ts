import { TodayStatus } from '../enums/org.enums';

export const ORG_ENDPOINTS = {
  chart: '/api/v1/org/chart',
  myTeam: '/api/v1/org/my-team',
} as const;

export const orgKeys = {
  all: ['org'] as const,
  chart: () => [...orgKeys.all, 'chart'] as const,
  myTeam: (scope: string) => [...orgKeys.all, 'my-team', scope] as const,
};

/** ?person= on the org chart opens the chart at that person. */
export const ORG_PERSON_PARAM = 'person';

/** "Away soon" on My team: leave starting within this many days. */
export const AWAY_SOON_DAYS = 14;

/** Kinetic colour tokens for each today status. */
export const TODAY_STATUS_CLASS = {
  [TodayStatus.Working]: 'bg-success-soft text-success',
  [TodayStatus.Leave]: 'bg-warning-soft text-warning',
  [TodayStatus.Holiday]: 'bg-info-soft text-info',
} as const satisfies Record<TodayStatus, string>;
