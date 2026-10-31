import React, { useState, useEffect } from 'react';
import { Crop, User, StockItem } from '../types';
import { X, Boxes, AlertTriangle, ShieldCheck, MapPin, Calendar, Tag, DollarSign } from 'lucide-react';

interface StockFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<StockItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  initialData?: StockItem | null;
  crops: Crop[];
  currentUser: User;
}

export const StockFormModal: React.FC<StockFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  crops,
  currentUser,
}) => {
  const isFarmer = currentUser.role === 'farmer';

  const [cropId, setCropId] = useState<string>('crop-wheat');
  const [quantity, setQuantity] = useState<number>(100);
  const [unit, setUnit] = useState<string>('PKR per 40 kg');
  const [grade, setGrade] = useState<'Grade A' | 'Grade B' | 'Export Quality' | 'Standard'>('Grade A');
  const [storageLocation, setStorageLocation] = useState<string>('');
  const [storedDate, setStoredDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [costPerUnit, setCostPerUnit] = useState<string>('');
  const [minThreshold, setMinThreshold] = useState<string>('');
  const [lotNumber, setLotNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setCropId(initialData.cropId);
      setQuantity(initialData.quantity);
      setUnit(initialData.unit);
      setGrade(initialData.grade);
      setStorageLocation(initialData.storageLocation);
      setStoredDate(initialData.storedDate);
      setCostPerUnit(initialData.costPerUnit ? initialData.costPerUnit.toString() : '');
      setMinThreshold(initialData.minThreshold ? initialData.minThreshold.toString() : '');
      setLotNumber(initialData.lotNumber || '');
      setNotes(initialData.notes || '');
    } else {
      const defaultCrop = crops[0] || { id: 'crop-wheat', unit: 'PKR per 40 kg' };
      setCropId(defaultCrop.id);
      setQuantity(100);
      setUnit(defaultCrop.unit || 'PKR per 40 kg');
      setGrade('Grade A');
      const prefix = isFarmer ? 'Farm Silo / Barn' : 'Central Warehouse / Terminal Depot';
      setStorageLocation(`${prefix} (${currentUser.district})`);
      setStoredDate(new Date().toISOString().split('T')[0]);
      setCostPerUnit('');
      setMinThreshold('25');
      setLotNumber(`${isFarmer ? 'LOT' : 'PROC'}-${defaultCrop.id.replace('crop-', '').toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`);
      setNotes('');
    }
    setError(null);
  }, [initialData, isOpen, crops, currentUser, isFarmer]);

  // When crop changes in create mode, adapt unit and auto lot number
  const handleCropChange = (newCropId: string) => {
    setCropId(newCropId);
    const selected = crops.find((c) => c.id === newCropId);
    if (selected) {
      setUnit(selected.unit);
      if (!initialData) {
        setLotNumber(`${isFarmer ? 'LOT' : 'PROC'}-${selected.id.replace('crop-', '').toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`);
      }
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (quantity <= 0) {
      setError('Quantity must be greater than 0.');
      return;
    }
    if (!storageLocation.trim()) {
      setError('Storage facility or location is required.');
      return;
    }

    const numCost = costPerUnit ? parseFloat(costPerUnit) : undefined;
    const numThreshold = minThreshold ? parseFloat(minThreshold) : undefined;

    let computedStatus: 'in_storage' | 'low_stock' | 'reserved' | 'dispatched' = 'in_storage';
    if (numThreshold && quantity <= numThreshold) {
      computedStatus = 'low_stock';
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        userId: currentUser.id,
        cropId,
        quantity,
        initialQuantity: initialData?.initialQuantity || quantity,
        unit,
        grade,
        storageLocation: storageLocation.trim(),
        storedDate,
        costPerUnit: numCost,
        minThreshold: numThreshold,
        status: computedStatus,
        lotNumber: lotNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError((err as Error)?.message || 'Failed to save stock item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedCrop = crops.find((c) => c.id === cropId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div
        className="bg-white rounded-2xl w-full max-w-xl border border-[#E8E7DF] shadow-2xl overflow-hidden my-8"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-[#FAF9F5] px-6 py-5 border-b border-[#E8E7DF] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2D452B]/10 flex items-center justify-center text-[#2D452B]">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#2D452B]">
                {initialData
                  ? 'Edit Stock Item'
                  : isFarmer
                  ? 'Record Harvested Produce Stock'
                  : 'Record Inward Commodity Stock'}
              </h2>
              <p className="text-xs text-[#767B70]">
                {isFarmer
                  ? 'Maintain farm storage lots, monitor inventory, and ready batches for market'
                  : 'Log inbound warehouse stock, procurement lots, and track reorder thresholds'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#767B70] hover:text-[#2F332C] p-1.5 rounded-lg hover:bg-[#E8E7DF]/50 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="bg-[#A32418]/10 border border-[#A32418]/20 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-[#A32418]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Crop Selector */}
          <div>
            <label className="block text-xs font-semibold text-[#2F332C] mb-1.5">
              Crop / Commodity <span className="text-[#A32418]">*</span>
            </label>
            <select
              value={cropId}
              onChange={(e) => handleCropChange(e.target.value)}
              className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.symbol} {c.name} {c.sindhiName ? `(${c.sindhiName})` : ''} · {c.category}
                </option>
              ))}
            </select>
          </div>

          {/* Lot Number & Grade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#2F332C] mb-1.5 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#767B70]" />
                <span>Batch / Lot Reference</span>
              </label>
              <input
                type="text"
                value={lotNumber}
                onChange={(e) => setLotNumber(e.target.value)}
                placeholder="e.g. LOT-WHT-2026-01"
                className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2F332C] mb-1.5 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#767B70]" />
                <span>Quality Grade</span>
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value as any)}
                className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
              >
                <option value="Grade A">Grade A (High Quality / اول)</option>
                <option value="Export Quality">Export Quality (اعليٰ معيار)</option>
                <option value="Grade B">Grade B (Standard Commercial)</option>
                <option value="Standard">Standard / Field Mix</option>
              </select>
            </div>
          </div>

          {/* Quantity & Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#2F332C] mb-1.5">
                Stock Quantity on Hand <span className="text-[#A32418]">*</span>
              </label>
              <input
                type="number"
                min="0.1"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
                className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B] tabular-nums"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2F332C] mb-1.5">
                Unit of Measure
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g. PKR per 40 kg, Bags, Tons"
                className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
              />
            </div>
          </div>

          {/* Storage Location & Stored Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#2F332C] mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#767B70]" />
                <span>Storage Facility / Location <span className="text-[#A32418]">*</span></span>
              </label>
              <input
                type="text"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                placeholder={isFarmer ? 'e.g. Farm Silo #1, Matli Godown' : 'e.g. Latifabad Silo, Sukkur Depot'}
                className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2F332C] mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#767B70]" />
                <span>{isFarmer ? 'Harvest / Stored Date' : 'Inward / Purchase Date'}</span>
              </label>
              <input
                type="date"
                value={storedDate}
                onChange={(e) => setStoredDate(e.target.value)}
                className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
              />
            </div>
          </div>

          {/* Financial: Cost per unit & Minimum Threshold */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#2F332C] mb-1.5 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-[#767B70]" />
                <span>{isFarmer ? 'Prod. Cost Basis (PKR/unit)' : 'Acquisition Price (PKR/unit)'}</span>
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={costPerUnit}
                onChange={(e) => setCostPerUnit(e.target.value)}
                placeholder="Optional (for margin tracking)"
                className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B] tabular-nums"
              />
              <span className="text-[10px] text-[#767B70] mt-1 block">
                Enables automated gain/loss calculation vs live market prices.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#2F332C] mb-1.5 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-[#767B70]" />
                <span>Low Stock Threshold Alert</span>
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={minThreshold}
                onChange={(e) => setMinThreshold(e.target.value)}
                placeholder="e.g. 30 (warns when <= 30)"
                className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B] tabular-nums"
              />
              <span className="text-[10px] text-[#767B70] mt-1 block">
                Highlights stock card in amber when quantity drops to this level.
              </span>
            </div>
          </div>

          {/* Storage & Condition Notes */}
          <div>
            <label className="block text-xs font-semibold text-[#2F332C] mb-1.5">
              Storage Notes & Quality Specifications
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Moisture 11.2%, kept in ventilated PP bags, pest inspected, ready for dispatch..."
              className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl px-3.5 py-2.5 text-sm text-[#2F332C] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-[#E8E7DF] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-[#E8E7DF] text-xs font-semibold text-[#767B70] hover:text-[#2F332C] hover:bg-[#FAF9F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#2D452B] hover:bg-[#4A6B42] text-white px-5 py-2.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Boxes className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving...' : initialData ? 'Update Stock Item' : 'Add to Stock'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
