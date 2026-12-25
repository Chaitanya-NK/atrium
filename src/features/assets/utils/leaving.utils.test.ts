import { describe, expect, it } from 'vitest';
import { AssetKind, AssetStatus, LeaverItemState } from '../enums/assets.enums';
import type { LeaverItem } from '../schemas/assets.schema';
import { leaverProgress } from './leaving.utils';

const item = (state: LeaverItemState): LeaverItem => ({
  assetId: '00000000-0000-4000-8000-000000000001',
  tag: 'LT-028',
  kind: AssetKind.Laptop,
  name: 'MacBook Air',
  serial: null,
  state,
  status: AssetStatus.InUse,
  on: '2026-12-24',
  note: null,
  condition: null,
  by: null,
});

describe('leaverProgress', () => {
  it('counts collected and not returned as done', () => {
    expect(
      leaverProgress([
        item(LeaverItemState.Collected),
        item(LeaverItemState.NotReturned),
        item(LeaverItemState.WithThem),
        item(LeaverItemState.WithThem),
      ]),
    ).toEqual({ total: 4, done: 2, open: 2, percent: 50 });
  });

  it('is complete with nothing to collect', () => {
    expect(leaverProgress([])).toEqual({ total: 0, done: 0, open: 0, percent: 100 });
  });
});
