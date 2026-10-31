// ============================================================
// FR-02 / FR-05 / FR-06 unit tests — price movement, ±5% market
// position badge and profit/scenario calculator math
// ============================================================
import { describe, it, expect } from 'vitest';
import {
  calculateDailyChange,
  calculateMarketPositionBadge,
  calculateProfit,
} from '../calculations';
import { PriceRecord } from '../../types';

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

describe('calculateDailyChange (FR-02)', () => {
  it('returns null for empty input', () => {
    expect(calculateDailyChange([])).toBeNull();
  });

  it('returns zero change and neutral direction for a single record', () => {
    const result = calculateDailyChange([
      mkPrice('crop-wheat', 'market-hyd', '2026-10-20', 5200),
    ]);
    expect(result).not.toBeNull();
    expect(result!.absoluteChange).toBe(0);
    expect(result!.percentageChange).toBe(0);
    expect(result!.direction).toBe('neutral');
    expect(result!.date).toBe('2026-10-20');
  });

  it('sorts ascending by date so unsorted input cannot invert the change', () => {
    // Intentionally newest-first input
    const records = [
      mkPrice('crop-wheat', 'market-hyd', '2026-10-21', 5500),
      mkPrice('crop-wheat', 'market-hyd', '2026-10-20', 5000),
    ];
    const result = calculateDailyChange(records)!;
    expect(result.latestPrice).toBe(5500);
    expect(result.previousPrice).toBe(5000);
    expect(result.absoluteChange).toBe(500);
    expect(result.percentageChange).toBe(10);
    expect(result.direction).toBe('up');
  });

  it('computes Absolute = Today − Yesterday and % = (diff / Yesterday) × 100', () => {
    const records = [
      mkPrice('crop-wheat', 'market-hyd', '2026-10-20', 8000),
      mkPrice('crop-wheat', 'market-hyd', '2026-10-21', 7200),
    ];
    const result = calculateDailyChange(records)!;
    expect(result.absoluteChange).toBe(-800);
    expect(result.percentageChange).toBe(-10);
    expect(result.direction).toBe('down');
  });

  it('returns null percentage when yesterday price is zero', () => {
    const records = [
      mkPrice('crop-wheat', 'market-hyd', '2026-10-20', 0),
      mkPrice('crop-wheat', 'market-hyd', '2026-10-21', 500),
    ];
    const result = calculateDailyChange(records)!;
    expect(result.absoluteChange).toBe(500);
    expect(result.percentageChange).toBeNull();
    expect(result.direction).toBe('up');
  });

  it('uses the two latest records of a full 14-day series', () => {
    const records = Array.from({ length: 14 }, (_, i) =>
      mkPrice(
        'crop-wheat',
        'market-hyd',
        `2026-10-${String(i + 1).padStart(2, '0')}`,
        1000 + i * 100
      )
    );
    const result = calculateDailyChange(records)!;
    expect(result.latestPrice).toBe(2300);
    expect(result.previousPrice).toBe(2200);
    expect(result.absoluteChange).toBe(100);
    expect(result.percentageChange).toBeCloseTo(4.5454, 3);
  });
});

describe('calculateMarketPositionBadge (FR-05, ±5% rule)', () => {
  // Latest day is 2026-10-21 with 3 markets: hyd 6000, suk 4000, mpk 5000 → μ = 5000
  const allPrices = [
    mkPrice('crop-wheat', 'market-hyd', '2026-10-20', 5000),
    mkPrice('crop-wheat', 'market-hyd', '2026-10-21', 6000),
    mkPrice('crop-wheat', 'market-suk', '2026-10-21', 4000),
    mkPrice('crop-wheat', 'market-mpk', '2026-10-21', 5000),
  ];

  it('computes mean μ across markets for the latest day only', () => {
    const result = calculateMarketPositionBadge(5000, 'crop-wheat', allPrices);
    expect(result.meanPrice).toBe(5000);
    expect(result.percentDiff).toBe(0);
  });

  it('labels asking < 0.95μ as Below Market', () => {
    const result = calculateMarketPositionBadge(4500, 'crop-wheat', allPrices);
    expect(result.position).toBe('below');
    expect(result.percentDiff).toBe(-10);
    expect(result.label).toContain('Below market');
  });

  it('labels asking exactly 0.95μ as Near Market (inclusive lower bound)', () => {
    const result = calculateMarketPositionBadge(4750, 'crop-wheat', allPrices);
    expect(result.position).toBe('near');
  });

  it('labels asking exactly 1.05μ as Near Market (inclusive upper bound)', () => {
    const result = calculateMarketPositionBadge(5250, 'crop-wheat', allPrices);
    expect(result.position).toBe('near');
  });

  it('labels asking > 1.05μ as Above Market', () => {
    const result = calculateMarketPositionBadge(6000, 'crop-wheat', allPrices);
    expect(result.position).toBe('above');
    expect(result.percentDiff).toBe(20);
    expect(result.label).toContain('Above market');
  });

  it('returns "Market comparison unavailable" when the crop has no prices', () => {
    const result = calculateMarketPositionBadge(5000, 'crop-rice', allPrices);
    expect(result.position).toBe('unavailable');
    expect(result.label).toBe('Market comparison unavailable');
    expect(result.meanPrice).toBeNull();
  });

  it('honours an explicit target date', () => {
    const result = calculateMarketPositionBadge(
      4500,
      'crop-wheat',
      allPrices,
      '2026-10-20'
    );
    // Only market-hyd has a record on 2026-10-20 (price 5000)
    expect(result.meanPrice).toBe(5000);
    expect(result.position).toBe('below');
  });
});

describe('calculateProfit (FR-06)', () => {
  it('Revenue = Q × P, Cost = Q × C, Profit = Revenue − Cost, Margin = Profit/Revenue × 100', () => {
    const result = calculateProfit({
      quantity: 40,
      baselineSellingPrice: 5500,
      costPerUnit: 4000,
      adjustmentPercent: 0,
    });
    expect(result.baselineRevenue).toBe(220000);
    expect(result.totalCost).toBe(160000);
    expect(result.baselineProfit).toBe(60000);
    expect(result.adjustedProfit).toBe(60000);
    expect(result.marginPercent).toBeCloseTo(27.2727, 3);
  });

  it('applies the −20% scenario: adjustedPrice = base × 0.8', () => {
    const result = calculateProfit({
      quantity: 100,
      baselineSellingPrice: 100,
      costPerUnit: 50,
      adjustmentPercent: -20,
    });
    expect(result.adjustedPrice).toBe(80);
    expect(result.adjustedRevenue).toBe(8000);
    expect(result.adjustedProfit).toBe(3000);
    expect(result.differenceOutcome).toBe(-2000);
  });

  it('applies the +20% scenario: adjustedPrice = base × 1.2', () => {
    const result = calculateProfit({
      quantity: 100,
      baselineSellingPrice: 100,
      costPerUnit: 50,
      adjustmentPercent: 20,
    });
    expect(result.adjustedPrice).toBe(120);
    expect(result.adjustedRevenue).toBe(12000);
    expect(result.adjustedProfit).toBe(7000);
    expect(result.differenceOutcome).toBe(2000);
  });

  it('returns null margin when revenue is zero', () => {
    const result = calculateProfit({
      quantity: 0,
      baselineSellingPrice: 100,
      costPerUnit: 50,
      adjustmentPercent: 0,
    });
    expect(result.adjustedRevenue).toBe(0);
    expect(result.marginPercent).toBeNull();
  });

  it('clamps negative inputs to zero', () => {
    const result = calculateProfit({
      quantity: -5,
      baselineSellingPrice: -100,
      costPerUnit: -50,
      adjustmentPercent: 0,
    });
    expect(result.quantity).toBe(0);
    expect(result.baselinePrice).toBe(0);
    expect(result.totalCost).toBe(0);
  });
});
