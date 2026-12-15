import { describe, expect, it } from 'vitest';
import { EmployeeStage, InviteState } from '../enums/employees.enums';
import { countsByStage, inviteState } from './employees.utils';

describe('countsByStage', () => {
  it('gives every tab a number, 0 when nobody is in it', () => {
    expect(countsByStage([{ stage: EmployeeStage.Active, total: 31 }])).toEqual({
      active: 31,
      invited: 0,
      leaving: 0,
      exited: 0,
    });
  });
});

describe('inviteState', () => {
  const now = new Date('2026-12-15T12:00:00Z');

  it('is pending until the link expires, then expired', () => {
    const sent = { inviteSentAt: '2026-12-10T12:00:00Z', inviteExpiresAt: '2026-12-17T12:00:00Z' };
    expect(inviteState(sent, now)).toBe(InviteState.Pending);
    expect(inviteState(sent, new Date('2026-12-17T12:00:00Z'))).toBe(InviteState.Expired);
  });

  it('is not sent when there is no live link', () => {
    expect(inviteState({ inviteSentAt: null, inviteExpiresAt: null }, now)).toBe(
      InviteState.NotSent,
    );
  });
});
