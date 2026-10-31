// ============================================================
// FR-08 unit tests — stock status transitions, adjustment
// validation and audit-trail note formatting
// ============================================================
import { describe, it, expect } from 'vitest';
import {
  deriveStockStatus,
  validateAdjustment,
  buildAdjustmentNote,
} from '../src/lib/stockLogic';

describe('deriveStockStatus (FR-08 auto transitions)', () => {
  it('zero quantity → dispatched', () => {
    expect(deriveStockStatus(0, 100, 'in_storage')).toBe('dispatched');
  });

  it('quantity at threshold → low_stock', () => {
    expect(deriveStockStatus(100, 100, 'in_storage')).toBe('low_stock');
  });

  it('quantity below threshold → low_stock', () => {
    expect(deriveStockStatus(50, 100, 'in_storage')).toBe('low_stock');
  });

  it('quantity above threshold → stays in_storage', () => {
    expect(deriveStockStatus(150, 100, 'in_storage')).toBe('in_storage');
  });

  it('recovers low_stock → in_storage when quantity rises above threshold', () => {
    expect(deriveStockStatus(150, 100, 'low_stock')).toBe('in_storage');
  });

  it('keeps reserved status while above threshold', () => {
    expect(deriveStockStatus(150, 100, 'reserved')).toBe('reserved');
  });

  it('null threshold never triggers low_stock', () => {
    expect(deriveStockStatus(5, null, 'in_storage')).toBe('in_storage');
  });
});

describe('validateAdjustment', () => {
  it('rejects adjustments that would drive stock below zero', () => {
    const result = validateAdjustment(10, -15, 5, 'in_storage');
    expect(result.error).toBeDefined();
    expect(result.newQuantity).toBeUndefined();
  });

  it('accepts a valid reduction and derives low_stock', () => {
    const result = validateAdjustment(100, -60, 50, 'in_storage');
    expect(result.error).toBeUndefined();
    expect(result.newQuantity).toBe(40);
    expect(result.newStatus).toBe('low_stock');
  });

  it('accepts additions and recovers from low_stock', () => {
    const result = validateAdjustment(40, 30, 50, 'low_stock');
    expect(result.newQuantity).toBe(70);
    expect(result.newStatus).toBe('in_storage');
  });

  it('full dispatch to zero → dispatched', () => {
    const result = validateAdjustment(100, -100, 50, 'in_storage');
    expect(result.newQuantity).toBe(0);
    expect(result.newStatus).toBe('dispatched');
  });
});

describe('buildAdjustmentNote (audit trail)', () => {
  it('formats positive deltas with a + sign and the reason', () => {
    expect(buildAdjustmentNote(50, 'harvest_arrival')).toBe(
      '[Adjust +50: harvest_arrival]'
    );
  });

  it('formats negative deltas without a + sign', () => {
    expect(buildAdjustmentNote(-20, 'sale')).toBe('[Adjust -20: sale]');
  });

  it('appends notes when provided', () => {
    expect(buildAdjustmentNote(-20, 'sale', 'truck dispatch to Sukkur')).toBe(
      '[Adjust -20: sale — truck dispatch to Sukkur]'
    );
  });

  it('falls back to a generic reason when none given', () => {
    expect(buildAdjustmentNote(5, '')).toBe('[Adjust +5: Quantity change]');
  });
});
