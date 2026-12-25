import { describe, expect, it } from 'vitest';
import { TicketTeam } from '../enums/helpdesk.enums';
import type { ReportTeam } from '../schemas/helpdesk.schema';
import { reportTotals } from './report.utils';

const row = (fields: Partial<ReportTeam>): ReportTeam => ({
  team: TicketTeam.It,
  people: [],
  opened: 0,
  resolved: 0,
  openNow: 0,
  replyMinutes: null,
  fixMinutes: null,
  onTimePct: null,
  rating: null,
  ratings: 0,
  ...fields,
});

describe('reportTotals', () => {
  it('adds counts and weights on-time and ratings by volume', () => {
    expect(
      reportTotals([
        row({ opened: 10, resolved: 8, openNow: 2, onTimePct: 100, rating: 5, ratings: 4 }),
        row({ opened: 4, resolved: 2, openNow: 1, onTimePct: 50, rating: 3, ratings: 1 }),
        row({ opened: 1 }),
      ]),
    ).toEqual({ opened: 15, resolved: 10, openNow: 3, onTimePct: 90, rating: 4.6, ratings: 5 });
  });

  it('has nothing to average when nothing was resolved or rated', () => {
    expect(reportTotals([row({ opened: 2 })])).toMatchObject({ onTimePct: null, rating: null });
  });
});
