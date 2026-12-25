import { describe, expect, it } from 'vitest';
import { AssetKind, AssetStatus, WarrantyState } from '../enums/assets.enums';
import type { AssetSummary } from '../schemas/assets.schema';
import { assetTotals, daysBetween, kindCounts, matchesSearch, warrantyState } from './assets.utils';

const TODAY = '2026-12-25';

const asset = (fields: Partial<AssetSummary>): AssetSummary => ({
  id: '00000000-0000-4000-8000-000000000001',
  tag: 'LT-014',
  kind: AssetKind.Laptop,
  name: 'MacBook Pro 14" M3',
  serial: 'C02XK1Q4MD6T',
  specs: '18 GB · 512 GB',
  status: AssetStatus.InUse,
  holder: {
    id: '00000000-0000-4000-8000-0000000000aa',
    name: 'Rahul Verma',
    title: 'Engineer',
    photoVersion: null,
  },
  assignedOn: '2024-06-19',
  location: 'Hyderabad',
  warrantyUntil: '2027-06-16',
  ...fields,
});

describe('warrantyState', () => {
  it('reads none, ended, ending within 90 days and fine', () => {
    expect(warrantyState(null, TODAY)).toBe(WarrantyState.None);
    expect(warrantyState('2026-12-24', TODAY)).toBe(WarrantyState.Ended);
    expect(warrantyState('2026-12-25', TODAY)).toBe(WarrantyState.EndsSoon);
    expect(warrantyState('2027-03-25', TODAY)).toBe(WarrantyState.EndsSoon);
    expect(warrantyState('2027-03-26', TODAY)).toBe(WarrantyState.Ok);
  });
});

describe('daysBetween', () => {
  it('counts whole days either way', () => {
    expect(daysBetween('2026-12-25', '2027-01-01')).toBe(7);
    expect(daysBetween('2027-01-01', '2026-12-25')).toBe(-7);
  });
});

describe('assetTotals', () => {
  it('counts statuses, the people with in-use assets, and warranties ending soon', () => {
    const rahul = asset({});
    const rahulMonitor = asset({
      tag: 'AC-031',
      kind: AssetKind.Accessory,
      warrantyUntil: '2027-02-01',
    });
    const stock = asset({
      tag: 'LT-040',
      status: AssetStatus.InStock,
      holder: null,
      warrantyUntil: '2027-01-10',
    });
    const repair = asset({ tag: 'LT-044', status: AssetStatus.InRepair, holder: null });
    const retired = asset({
      tag: 'LT-090',
      status: AssetStatus.Retired,
      holder: null,
      warrantyUntil: '2027-01-05',
    });
    expect(assetTotals([rahul, rahulMonitor, stock, repair, retired], TODAY)).toEqual({
      inUse: 2,
      people: 1,
      inStock: 1,
      inRepair: 1,
      warrantySoon: 2,
    });
  });
});

describe('kindCounts', () => {
  it('has every kind, zero when there are none', () => {
    const counts = kindCounts([asset({}), asset({ kind: AssetKind.Key })]);
    expect(counts).toEqual({ laptop: 1, phone: 0, accessory: 0, access_card: 0, key: 1 });
  });
});

describe('matchesSearch', () => {
  it('finds by tag, serial, model and holder, ignoring case and spaces', () => {
    const a = asset({});
    expect(matchesSearch(a, '')).toBe(true);
    expect(matchesSearch(a, ' lt-014 ')).toBe(true);
    expect(matchesSearch(a, 'md6t')).toBe(true);
    expect(matchesSearch(a, 'macbook')).toBe(true);
    expect(matchesSearch(a, 'rahul')).toBe(true);
    expect(matchesSearch(a, 'pixel')).toBe(false);
  });
});
