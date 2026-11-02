// ============================================================
// FR-04 unit tests — alert condition matching, latest-price map
// and the lastTriggeredAt deduplication state machine
// ============================================================
import { describe, it, expect } from 'vitest';
import {
  isConditionTriggered,
  buildLatestPriceMap,
  evaluateAlert,
} from '../alertEvaluation';
import { Alert, PriceRecord } from '../../types';

const mkPrice = (
  cropId: string,
  marketId: string,
  date: string,
  price: number
): PriceRecord => ({
  id: `p-${cropId}-${marketId}-${date}`,
  cropId,
  marketId,
  date,
  price,
  unit: 'PKR per 40 kg',
  sourceLabel: 'Mandi Board',
});

const mkAlert = (overrides: Partial<Alert> = {}): Alert => ({
  id: 'alert-1',
  userId: 'user-01',
  cropId: 'crop-wheat',
  marketId: 'market-hyd',
  condition: 'above',
  targetPrice: 5000,
  isEnabled: true,
  lastEvaluatedPrice: null,
  lastTriggeredAt: null,
  createdAt: '2026-10-01T00:00:00.000Z',
  ...overrides,
});

describe('isConditionTriggered (FR-04)', () => {
  it('above triggers when current >= target', () => {
    expect(isConditionTriggered('above', 5000, 5000)).toBe(true);
    expect(isConditionTriggered('above', 5001, 5000)).toBe(true);
    expect(isConditionTriggered('above', 4999, 5000)).toBe(false);
  });

  it('below triggers when current <= target', () => {
    expect(isConditionTriggered('below', 5000, 5000)).toBe(true);
    expect(isConditionTriggered('below', 4999, 5000)).toBe(true);
    expect(isConditionTriggered('below', 5001, 5000)).toBe(false);
  });
});

describe('buildLatestPriceMap', () => {
  it('keeps only the most recent record per crop/market pair', () => {
    const map = buildLatestPriceMap([
      mkPrice('crop-wheat', 'market-hyd', '2026-10-19', 4800),
      mkPrice('crop-wheat', 'market-hyd', '2026-10-20', 5200),
      mkPrice('crop-rice', 'market-hyd', '2026-10-20', 9000),
    ]);
    expect(map.size).toBe(2);
    expect(map.get('crop-wheat_market-hyd')!.price).toBe(5200);
    expect(map.get('crop-rice_market-hyd')!.price).toBe(9000);
  });

  it('handles unsorted input deterministically', () => {
    const map = buildLatestPriceMap([
      mkPrice('crop-wheat', 'market-hyd', '2026-10-21', 5300),
      mkPrice('crop-wheat', 'market-hyd', '2026-10-19', 4800),
      mkPrice('crop-wheat', 'market-hyd', '2026-10-20', 5200),
    ]);
    expect(map.get('crop-wheat_market-hyd')!.date).toBe('2026-10-21');
  });
});

describe('evaluateAlert dedup state machine (FR-04)', () => {
  const now = '2026-10-24T10:00:00.000Z';
  const map = buildLatestPriceMap([
    mkPrice('crop-wheat', 'market-hyd', '2026-10-24', 5200),
  ]);

  it('first trigger: sets lastTriggeredAt and newlyTriggered=true', () => {
    const result = evaluateAlert(mkAlert({ targetPrice: 5000 }), map, now);
    expect(result.newlyTriggered).toBe(true);
    expect(result.alert.lastTriggeredAt).toBe(now);
    expect(result.alert.lastEvaluatedPrice).toBe(5200);
    expect(result.changed).toBe(true);
  });

  it('does not re-notify while the condition remains met (no spam)', () => {
    const result = evaluateAlert(
      mkAlert({ targetPrice: 5000, lastTriggeredAt: now, lastEvaluatedPrice: 5200 }),
      map,
      now
    );
    expect(result.newlyTriggered).toBe(false);
    expect(result.alert.lastTriggeredAt).toBe(now);
    expect(result.changed).toBe(false);
  });

  it('resets lastTriggeredAt when the condition clears (re-arm)', () => {
    const result = evaluateAlert(
      mkAlert({ targetPrice: 6000, lastTriggeredAt: now, lastEvaluatedPrice: 5200 }),
      map,
      now
    );
    expect(result.newlyTriggered).toBe(false);
    expect(result.alert.lastTriggeredAt).toBeNull();
    expect(result.changed).toBe(true);
  });

  it('re-triggers after a clear (notifies again)', () => {
    const result = evaluateAlert(
      mkAlert({ targetPrice: 5000, lastTriggeredAt: null, lastEvaluatedPrice: 4800 }),
      map,
      now
    );
    expect(result.newlyTriggered).toBe(true);
    expect(result.alert.lastTriggeredAt).toBe(now);
  });

  it('evaluates below-condition alerts', () => {
    const result = evaluateAlert(
      mkAlert({ condition: 'below', targetPrice: 5300 }),
      map,
      now
    );
    expect(result.newlyTriggered).toBe(true);
  });

  it('leaves disabled alerts untouched', () => {
    const alert = mkAlert({ isEnabled: false });
    const result = evaluateAlert(alert, map, now);
    expect(result.newlyTriggered).toBe(false);
    expect(result.changed).toBe(false);
    expect(result.alert).toBe(alert);
  });

  it('does not trigger when no price record exists for the pair', () => {
    const result = evaluateAlert(mkAlert({ cropId: 'crop-rice' }), map, now);
    expect(result.newlyTriggered).toBe(false);
    expect(result.alert.lastEvaluatedPrice).toBeNull();
    expect(result.alert.lastTriggeredAt).toBeNull();
  });
});
