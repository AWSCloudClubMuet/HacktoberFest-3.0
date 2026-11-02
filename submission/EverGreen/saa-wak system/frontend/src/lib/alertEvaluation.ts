// ============================================================
// FR-04: Price-alert evaluation engine (pure & deterministic)
// Extracted for unit testing and shared by api.ts.
//
// Dedup rule (lastTriggeredAt):
//  - condition met & never triggered before → newly triggered (notify)
//  - condition met & already triggered      → stay silent (no spam)
//  - condition no longer met                → reset so it can re-trigger
// ============================================================
import { Alert, PriceRecord } from '../types';

export interface AlertEvaluationResult {
  alert: Alert;
  newlyTriggered: boolean;
  changed: boolean;
}

/** FR-04: above → current >= target, below → current <= target. */
export function isConditionTriggered(
  condition: 'above' | 'below',
  currentPrice: number,
  targetPrice: number
): boolean {
  return condition === 'above' ? currentPrice >= targetPrice : currentPrice <= targetPrice;
}

/**
 * Builds cropId_marketId → latest (most recent date) price record map.
 * Handles unsorted input deterministically.
 */
export function buildLatestPriceMap(prices: PriceRecord[]): Map<string, PriceRecord> {
  const map = new Map<string, PriceRecord>();
  for (const p of prices) {
    const key = `${p.cropId}_${p.marketId}`;
    const existing = map.get(key);
    if (!existing || p.date.localeCompare(existing.date) > 0) map.set(key, p);
  }
  return map;
}

/** Evaluates a single alert against the latest known price. */
export function evaluateAlert(
  alert: Alert,
  latestPriceMap: Map<string, PriceRecord>,
  now: string
): AlertEvaluationResult {
  if (!alert.isEnabled) {
    return { alert, newlyTriggered: false, changed: false };
  }

  const record = latestPriceMap.get(`${alert.cropId}_${alert.marketId}`);
  const price = record ? record.price : null;
  const triggered = price !== null && isConditionTriggered(alert.condition, price, alert.targetPrice);

  let lastTriggeredAt = alert.lastTriggeredAt ?? null;
  if (triggered && !lastTriggeredAt) {
    lastTriggeredAt = now; // first time this condition became true
  } else if (!triggered) {
    lastTriggeredAt = null; // condition cleared → allow future re-trigger
  }

  const changed =
    (price ?? null) !== (alert.lastEvaluatedPrice ?? null) ||
    lastTriggeredAt !== (alert.lastTriggeredAt ?? null);

  return {
    alert: { ...alert, lastEvaluatedPrice: price ?? null, lastTriggeredAt },
    newlyTriggered: triggered && !alert.lastTriggeredAt,
    changed,
  };
}
