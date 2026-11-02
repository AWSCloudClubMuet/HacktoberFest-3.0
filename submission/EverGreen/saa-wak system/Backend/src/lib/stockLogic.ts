// ============================================================
// Pure stock & inventory business logic (FR-08)
// Extracted for deterministic unit testing
// ============================================================

export type StockStatus = 'in_storage' | 'low_stock' | 'reserved' | 'dispatched';

export interface StockState {
  quantity: number;
  minThreshold: number | null;
  status: StockStatus;
}

/**
 * Derives the correct status after a quantity change (create / patch / adjust).
 * Rules (FR-08):
 *  - quantity === 0                → dispatched
 *  - quantity <= minThreshold      → low_stock
 *  - previously low & now above    → in_storage
 *  - otherwise keep the existing status unless explicitly overridden.
 */
export function deriveStockStatus(
  quantity: number,
  minThreshold: number | null,
  currentStatus: StockStatus
): StockStatus {
  if (quantity <= 0) return 'dispatched';
  if (minThreshold !== null && minThreshold !== undefined && quantity <= minThreshold) {
    return 'low_stock';
  }
  if (currentStatus === 'low_stock') return 'in_storage';
  return currentStatus;
}

/**
 * Validates a manual quantity adjustment against current quantity.
 * Returns an error message when the adjustment would drive stock negative.
 */
export function validateAdjustment(
  currentQuantity: number,
  delta: number,
  minThreshold: number | null,
  currentStatus: StockStatus
): { error?: string; newQuantity?: number; newStatus?: StockStatus } {
  const newQuantity = currentQuantity + delta;
  if (newQuantity < 0) {
    return {
      error: `Adjustment of ${delta} would drive stock below zero (current quantity: ${currentQuantity}).`,
    };
  }
  return {
    newQuantity,
    newStatus: deriveStockStatus(newQuantity, minThreshold, currentStatus),
  };
}

/** Formats a human-readable audit-trail note for a manual adjustment. */
export function buildAdjustmentNote(
  delta: number,
  reason: string,
  notes?: string
): string {
  const signed = delta > 0 ? `+${delta}` : `${delta}`;
  return `[Adjust ${signed}: ${reason || 'Quantity change'}${notes ? ` — ${notes}` : ''}]`;
}
