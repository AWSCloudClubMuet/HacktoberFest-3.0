import React, { useState } from 'react';
import { StockItem, Crop, User } from '../types';
import { X, Plus, Minus, AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';

interface StockAdjustModalProps {
  isOpen: boolean;
  onClose: () => void;
  stockItem: StockItem | null;
  crop?: Crop;
  currentUser: User;
  onAdjust: (id: string, delta: number, reason: string, notes?: string) => Promise<void>;
}

export const StockAdjustModal: React.FC<StockAdjustModalProps> = ({
  isOpen,
  onClose,
  stockItem,
  crop,
  currentUser,
  onAdjust,
}) => {
  if (!isOpen || !stockItem) return null;

  const isFarmer = currentUser.role === 'farmer';

  const [direction, setDirection] = useState<'add' | 'deduct'>('deduct');
  const [amount, setAmount] = useState<number>(10);
  const [reason, setReason] = useState<string>(isFarmer ? 'Local Farm-Gate Sale' : 'Dispatched to Retail / Mill');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const delta = direction === 'add' ? amount : -amount;
  const currentQuantity = stockItem.quantity;
  const projectedQuantity = Math.max(0, currentQuantity + delta);
  const isOverDeduct = direction === 'deduct' && amount > currentQuantity;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (amount <= 0) {
      setError('Adjustment quantity must be greater than 0.');
      return;
    }
    if (isOverDeduct) {
      setError(`Cannot deduct ${amount} units. Current stock on hand is ${currentQuantity}.`);
      return;
    }

    setIsSubmitting(true);
    try {
      await onAdjust(stockItem.id, delta, reason, notes.trim() || undefined);
      onClose();
    } catch (err) {
      setError((err as Error)?.message || 'Failed to adjust stock quantity.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const farmerReasons = [
    'Fresh Harvest Arrival / New Threshing',
    'Local Farm-Gate Cash Sale',
    'Listed on Sindh Mandi Marketplace',
    'Spoilage / Weather Damage / Moisture Loss',
    'Personal / Household Consumption',
    'Physical Audit Correction',
  ];

  const buyerReasons = [
    'Procured Delivery Received from Mandi',
    'Dispatched to Retail / Wholesaler Customer',
    'Sent to Mill / Ginning / Processing',
    'Export Shipment Dispatch',
    'Storage Shrinkage / Handling Loss',
    'Inventory Audit Correction',
  ];

  const activeReasons = isFarmer ? farmerReasons : buyerReasons;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div
        className="bg-white rounded-2xl w-full max-w-md border border-[#E8E7DF] shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-[#FAF9F5] px-5 py-4 border-b border-[#E8E7DF] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">{crop?.symbol || '📦'}</span>
            <div>
              <h2 className="text-base font-bold text-[#2D452B]">
                Quick Stock Adjustment
              </h2>
              <p className="text-xs text-[#767B70]">
                {stockItem.lotNumber || 'Batch'} · {crop?.name || stockItem.cropId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#767B70] hover:text-[#2F332C] p-1.5 rounded-lg hover:bg-[#E8E7DF]/50 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="bg-[#A32418]/10 border border-[#A32418]/20 rounded-xl p-3 flex items-start gap-2 text-xs text-[#A32418]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Direction toggle */}
          <div>
            <label className="block text-xs font-semibold text-[#2F332C] mb-1.5">
              Adjustment Type
            </label>
            <div className="grid grid-cols-2 gap-2 bg-[#FAF9F5] p-1 rounded-xl border border-[#E8E7DF]">
              <button
                type="button"
                onClick={() => {
                  setDirection('add');
                  setReason(activeReasons[0]);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  direction === 'add'
                    ? 'bg-[#186F43] text-white shadow-xs'
                    : 'text-[#767B70] hover:text-[#2F332C]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Receive / Add (+)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDirection('deduct');
                  setReason(activeReasons[1] || activeReasons[0]);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  direction === 'deduct'
                    ? 'bg-[#8A4C07] text-white shadow-xs'
                    : 'text-[#767B70] hover:text-[#2F332C]'
                }`}
              >
                <Minus className="w-3.5 h-3.5" />
                <span>Dispatch / Deduct (-)</span>
              </button>
            </div>
          </div>

          {/* Amount input */}
          <div>
            <label className="block text-xs font-semibold text-[#2F332C] mb-1.5">
              Quantity to {direction === 'add' ? 'Add' : 'Deduct'} ({stockItem.unit})
            </label>
            <input
              type="number"
              min="0.1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
              className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-base font-semibold text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B] tabular-nums"
              required
            />
          </div>

          {/* Live Preview Box */}
          <div className="bg-[#FAF9F5] p-3.5 rounded-xl border border-[#E8E7DF] flex items-center justify-between text-xs">
            <div>
              <span className="text-[#767B70] block text-[11px]">Current on Hand</span>
              <span className="font-bold text-[#2F332C] tabular-nums text-sm">
                {currentQuantity} {stockItem.unit}
              </span>
            </div>
            <ArrowRight className="w-4 h-4 text-[#767B70]" />
            <div className="text-right">
              <span className="text-[#767B70] block text-[11px]">New Projected Stock</span>
              <span
                className={`font-bold tabular-nums text-sm ${
                  isOverDeduct
                    ? 'text-[#A32418]'
                    : projectedQuantity <= (stockItem.minThreshold || 0)
                    ? 'text-[#8A4C07]'
                    : 'text-[#186F43]'
                }`}
              >
                {projectedQuantity} {stockItem.unit}
              </span>
            </div>
          </div>

          {/* Reason Selector */}
          <div>
            <label className="block text-xs font-semibold text-[#2F332C] mb-1.5">
              Reason for Adjustment
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-xs text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
            >
              {activeReasons.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* Audit Note */}
          <div>
            <label className="block text-xs font-semibold text-[#2F332C] mb-1.5">
              Optional Reference / Gate Pass Note
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Truck # TAZ-492, buyer payment received, etc."
              className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2 text-xs text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
            />
          </div>

          {/* Action buttons */}
          <div className="pt-2 border-t border-[#E8E7DF] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 rounded-xl border border-[#E8E7DF] text-xs font-semibold text-[#767B70] hover:text-[#2F332C] hover:bg-[#FAF9F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isOverDeduct}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs ${
                direction === 'add'
                  ? 'bg-[#186F43] hover:bg-[#125834] text-white'
                  : 'bg-[#8A4C07] hover:bg-[#703D05] text-white'
              } ${isOverDeduct ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Applying...' : `Apply ${direction === 'add' ? '+' : '-'}${amount}`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
