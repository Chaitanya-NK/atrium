import { describe, expect, it } from 'vitest';
import { QueueView, TicketPriority, TicketStatus } from '../enums/helpdesk.enums';
import type { QueueTicket } from '../schemas/helpdesk.schema';
import { DueKind, dueInfo, durationLabel, inQueueView, matchesTicket } from './helpdesk.utils';

const ME = '00000000-0000-4000-8000-0000000000aa';
const person = (id: string, name: string) => ({ id, name, title: 'Engineer', photoVersion: null });

const ticket = (fields: Partial<QueueTicket>): QueueTicket => ({
  id: '00000000-0000-4000-8000-000000000001',
  ref: 'IT-218',
  category: 'hardware',
  subject: 'Laptop fan very loud during builds',
  status: TicketStatus.InProgress,
  priority: TicketPriority.Normal,
  requester: person('00000000-0000-4000-8000-0000000000bb', 'Rahul Verma'),
  location: 'Hyderabad',
  assignee: person(ME, 'Sameer Khan'),
  assetTag: 'LT-014',
  createdAt: '2026-12-22T04:42:00.000Z',
  updatedAt: '2026-12-25T06:50:00.000Z',
  replies: 4,
  firstRepliedAt: '2026-12-22T05:35:00.000Z',
  replyDue: '2026-12-23T04:42:00.000Z',
  fixDue: '2026-12-25T04:42:00.000Z',
  rating: null,
  ...fields,
});

describe('inQueueView', () => {
  it('sorts tickets into the chips', () => {
    const open = ticket({ status: TicketStatus.Open, assignee: null });
    const mine = ticket({});
    const waiting = ticket({ status: TicketStatus.Waiting });
    const resolved = ticket({ status: TicketStatus.Resolved });
    const all = [open, mine, waiting, resolved];
    const count = (view: QueueView) => all.filter((t) => inQueueView(t, view, ME)).length;
    expect(count(QueueView.Unassigned)).toBe(1);
    expect(count(QueueView.Mine)).toBe(2);
    expect(count(QueueView.Open)).toBe(3);
    expect(count(QueueView.Waiting)).toBe(1);
    expect(count(QueueView.Resolved)).toBe(1);
  });
});

describe('matchesTicket', () => {
  it('finds by reference, subject, people and asset, ignoring case', () => {
    const t = ticket({});
    expect(matchesTicket(t, '')).toBe(true);
    expect(matchesTicket(t, 'it-218')).toBe(true);
    expect(matchesTicket(t, 'FAN')).toBe(true);
    expect(matchesTicket(t, 'rahul')).toBe(true);
    expect(matchesTicket(t, 'sameer')).toBe(true);
    expect(matchesTicket(t, 'lt-014')).toBe(true);
    expect(matchesTicket(t, 'vpn')).toBe(false);
  });
});

describe('dueInfo', () => {
  const now = new Date('2026-12-25T10:00:00.000Z');
  const base = {
    firstRepliedAt: null,
    replyDue: '2026-12-25T11:00:00.000Z',
    fixDue: '2026-12-25T09:00:00.000Z',
  };
  it('is the first reply until someone answers, then the fix', () => {
    expect(dueInfo({ ...base, status: TicketStatus.Open }, now)).toEqual({
      kind: DueKind.Reply,
      at: base.replyDue,
      late: false,
    });
    expect(
      dueInfo(
        { ...base, status: TicketStatus.InProgress, firstRepliedAt: '2026-12-25T08:00:00.000Z' },
        now,
      ),
    ).toEqual({ kind: DueKind.Fix, at: base.fixDue, late: true });
  });
  it('stops while waiting, and is done once resolved', () => {
    expect(dueInfo({ ...base, status: TicketStatus.Waiting }, now).kind).toBe(DueKind.Paused);
    expect(dueInfo({ ...base, status: TicketStatus.Resolved }, now).kind).toBe(DueKind.Done);
  });
});

describe('durationLabel', () => {
  it('reads minutes, hours and days', () => {
    expect(durationLabel(null)).toBe('—');
    expect(durationLabel(45)).toBe('45m');
    expect(durationLabel(120)).toBe('2h');
    expect(durationLabel(85)).toBe('1h 25m');
    expect(durationLabel(3024)).toBe('2.1 days');
  });
});
