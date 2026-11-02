import React, { useState, useMemo } from 'react';
import { StockItem, Crop, Market, PriceRecord, User, Listing } from '../types';
import { formatPKR, formatDate } from '../lib/formatters';
import { StockFormModal } from '../components/StockFormModal';
import { StockAdjustModal } from '../components/StockAdjustModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  Boxes,
  Plus,
  Search,
  Filter,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Layers,
  MapPin,
  Calendar,
  Tag,
  Edit2,
  Trash2,
  ArrowUpDown,
  Store,
  CheckCircle2,
  LayoutGrid,
  List,
  Sparkles,
  DollarSign,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';

interface StockPageProps {
  stockItems: StockItem[];
  crops: Crop[];
  markets: Market[];
  allPrices: PriceRecord[];
  currentUser: User;
  onCreateStockItem: (data: Omit<StockItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateStockItem: (id: string, updates: Partial<Omit<StockItem, 'id' | 'createdAt'>>) => Promise<void>;
  onAdjustStockQuantity: (id: string, delta: number, reason: string, notes?: string) => Promise<void>;
  onDeleteStockItem: (id: string) => Promise<void>;
  onConvertToListing?: (stockItem: StockItem) => void;
}

export const StockPage: React.FC<StockPageProps> = ({
  stockItems,
  crops,
  markets,
  allPrices,
  currentUser,
  onCreateStockItem,
  onUpdateStockItem,
  onAdjustStockQuantity,
  onDeleteStockItem,
  onConvertToListing,
}) => {
  const isFarmer = currentUser.role === 'farmer';

  // Filter items belonging to the current user
  const userStock = useMemo(() => {
    return stockItems.filter((s) => s.userId === currentUser.id);
  }, [stockItems, currentUser.id]);

  // UI state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);
  const [adjustingItem, setAdjustingItem] = useState<StockItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<StockItem | null>(null);

  // Helper map for crops
  const cropMap = useMemo(() => {
    const map = new Map<string, Crop>();
    crops.forEach((c) => map.set(c.id, c));
    return map;
  }, [crops]);

  // Helper to fetch latest price for a crop (default Hyderabad Mandi)
  const getCropLatestPrice = (cropId: string): number => {
    const cropPrices = allPrices.filter((p) => p.cropId === cropId);
    if (cropPrices.length === 0) return 0;
    const sorted = [...cropPrices].sort((a, b) => b.date.localeCompare(a.date));
    return sorted[0]?.price ?? 0;
  };

  // Portfolio calculations
  const portfolioMetrics = useMemo(() => {
    let totalValue = 0;
    let totalCostBasis = 0;
    let totalQuantity = 0;
    let lowStockCount = 0;

    userStock.forEach((item) => {
      const price = getCropLatestPrice(item.cropId);
      const val = item.quantity * price;
      totalValue += val;
      totalQuantity += item.quantity;

      if (item.costPerUnit) {
        totalCostBasis += item.quantity * item.costPerUnit;
      }

      const isLow =
        item.status === 'low_stock' ||
        (item.minThreshold !== undefined &&
          item.minThreshold !== null &&
          item.quantity <= item.minThreshold);
      if (isLow) {
        lowStockCount++;
      }
    });

    const unrealizedGain = totalCostBasis > 0 ? totalValue - totalCostBasis : 0;
    const marginPercent =
      totalCostBasis > 0 ? (unrealizedGain / totalCostBasis) * 100 : null;

    return {
      totalValue,
      totalCostBasis,
      totalQuantity,
      lowStockCount,
      unrealizedGain,
      marginPercent,
      lotCount: userStock.length,
    };
  }, [userStock, allPrices]);

  // Categories
  const categories = ['All', 'Grains', 'Cash Crops', 'Vegetables', 'Fruits', 'Spices'];

  // Filtered stock items
  const filteredStock = useMemo(() => {
    return userStock.filter((item) => {
      const crop = cropMap.get(item.cropId);
      const cropName = crop?.name || item.cropId;
      const sindhiName = crop?.sindhiName || '';
      const lot = item.lotNumber || '';
      const location = item.storageLocation || '';
      const notes = item.notes || '';

      // Search match
      const query = searchQuery.toLowerCase().trim();
      if (query) {
        const matchesQuery =
          cropName.toLowerCase().includes(query) ||
          sindhiName.toLowerCase().includes(query) ||
          lot.toLowerCase().includes(query) ||
          location.toLowerCase().includes(query) ||
          notes.toLowerCase().includes(query);
        if (!matchesQuery) return false;
      }

      // Category match
      if (selectedCategory !== 'All') {
        const itemCat = crop?.category?.replace(/\s+/g, '') || '';
        const selectedNormalized = selectedCategory.replace(/\s+/g, '');
        if (itemCat !== selectedNormalized && crop?.category !== selectedCategory) {
          return false;
        }
      }

      // Status match
      if (statusFilter === 'in_storage') {
        return item.status === 'in_storage';
      }
      if (statusFilter === 'low_stock') {
        return (
          item.status === 'low_stock' ||
          (item.minThreshold !== undefined &&
            item.minThreshold !== null &&
            item.quantity <= item.minThreshold)
        );
      }
      if (statusFilter === 'reserved') {
        return item.status === 'reserved';
      }

      return true;
    });
  }, [userStock, searchQuery, selectedCategory, statusFilter, cropMap]);

  // Handlers
  const handleFormSubmit = async (
    data: Omit<StockItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    if (editingItem) {
      await onUpdateStockItem(editingItem.id, data);
    } else {
      await onCreateStockItem(data);
    }
  };

  const handleConfirmDelete = async () => {
    if (deletingItem) {
      await onDeleteStockItem(deletingItem.id);
      setDeletingItem(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E8E7DF]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#4A6B42] mb-1 font-mono">
              <span>{isFarmer ? 'Farm Produce Reserve' : 'Commercial Procurement'}</span>
              <span>·</span>
              <span className="font-urdu">{isFarmer ? 'فارم اسٹاک اور ذخیرہ' : 'خریداری اور گودام اسٹاک'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#2D452B]">
              {isFarmer
                ? 'Produce Stock & Storage Inventory'
                : 'Warehouse Reserves & Inward Commodities'}
            </h2>
            <p className="text-xs sm:text-sm text-[#767B70] mt-1 max-w-2xl">
              {isFarmer
                ? 'Maintain farm storage lots, monitor crop condition, track real-time mandi portfolio value, and publish directly to the Sindh Produce Marketplace.'
                : 'Monitor commercial reserves across Sindh godowns, compare acquisition costs against live mandi prices, and prevent stock-outs with automated threshold alerts.'}
            </p>
          </div>

          {/* FR-01: stock mutations are farmer-only — buyers get view-only */}
          {isFarmer && (
            <div className="flex items-center gap-2.5 self-start md:self-center">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsFormOpen(true);
                }}
                className="bg-[#2D452B] hover:bg-[#4A6B42] text-white px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Add Harvest Stock</span>
              </button>
            </div>
          )}
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-6 mt-6 border-t border-[#E8E7DF]">
          {/* Card 1: Estimated Valuation */}
          <div className="bg-[#FAF9F5] p-4 rounded-xl border border-[#E8E7DF]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#767B70]">
                Estimated Stock Valuation
              </span>
              <DollarSign className="w-4 h-4 text-[#186F43]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-[#2D452B] mt-1 tabular-nums">
              {formatPKR(portfolioMetrics.totalValue)}
            </div>
            <span className="text-[10px] text-[#767B70] mt-0.5 block">
              Calculated via live mandi rates
            </span>
          </div>

          {/* Card 2: Quantity on Hand */}
          <div className="bg-[#FAF9F5] p-4 rounded-xl border border-[#E8E7DF]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#767B70]">
                Total Volume Stored
              </span>
              <Boxes className="w-4 h-4 text-[#4A6B42]" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-[#2F332C] mt-1 tabular-nums">
              {portfolioMetrics.totalQuantity.toLocaleString()}{' '}
              <span className="text-xs font-normal text-[#767B70]">Maunds/Bags</span>
            </div>
            <span className="text-[10px] text-[#767B70] mt-0.5 block">
              Across {portfolioMetrics.lotCount} distinct lots
            </span>
          </div>

          {/* Card 3: Unrealized Gain / Ready for Market */}
          <div className="bg-[#FAF9F5] p-4 rounded-xl border border-[#E8E7DF]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#767B70]">
                {isFarmer ? 'Ready for Marketplace' : 'Unrealized Gain / Margin'}
              </span>
              {isFarmer ? (
                <Store className="w-4 h-4 text-[#186F43]" />
              ) : portfolioMetrics.unrealizedGain >= 0 ? (
                <TrendingUp className="w-4 h-4 text-[#186F43]" />
              ) : (
                <TrendingDown className="w-4 h-4 text-[#A32418]" />
              )}
            </div>
            <div
              className={`text-xl sm:text-2xl font-bold mt-1 tabular-nums ${
                isFarmer
                  ? 'text-[#186F43]'
                  : portfolioMetrics.unrealizedGain >= 0
                  ? 'text-[#186F43]'
                  : 'text-[#A32418]'
              }`}
            >
              {isFarmer
                ? `${portfolioMetrics.lotCount} Lots Available`
                : `${portfolioMetrics.unrealizedGain >= 0 ? '+' : ''}${formatPKR(
                    portfolioMetrics.unrealizedGain
                  )}`}
            </div>
            <span className="text-[10px] text-[#767B70] mt-0.5 block">
              {isFarmer
                ? 'Convertible to market listing in 1 click'
                : portfolioMetrics.marginPercent !== null
                ? `${portfolioMetrics.marginPercent.toFixed(1)}% vs purchase cost`
                : 'Add cost basis to track ROI'}
            </span>
          </div>

          {/* Card 4: Low Stock / Reorder Alerts */}
          <div
            onClick={() => setStatusFilter(statusFilter === 'low_stock' ? 'all' : 'low_stock')}
            className={`p-4 rounded-xl border transition-all cursor-pointer ${
              portfolioMetrics.lowStockCount > 0
                ? 'bg-[#8A4C07]/5 border-[#8A4C07]/30 hover:border-[#8A4C07]'
                : 'bg-[#FAF9F5] border-[#E8E7DF]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#767B70]">
                Low Stock Alerts
              </span>
              <AlertTriangle
                className={`w-4 h-4 ${
                  portfolioMetrics.lowStockCount > 0 ? 'text-[#8A4C07]' : 'text-[#767B70]'
                }`}
              />
            </div>
            <div
              className={`text-xl sm:text-2xl font-bold mt-1 tabular-nums ${
                portfolioMetrics.lowStockCount > 0 ? 'text-[#8A4C07]' : 'text-[#2F332C]'
              }`}
            >
              {portfolioMetrics.lowStockCount} Lot(s)
            </div>
            <span className="text-[10px] text-[#767B70] mt-0.5 block">
              {portfolioMetrics.lowStockCount > 0
                ? 'Below minimum threshold · Click to filter'
                : 'All stock levels above safety threshold'}
            </span>
          </div>
        </div>
      </div>

      {/* Critical Stock Alert Banner if any */}
      {portfolioMetrics.lowStockCount > 0 && statusFilter !== 'low_stock' && (
        <div className="bg-[#8A4C07]/10 border border-[#8A4C07]/25 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#8A4C07]/20 flex items-center justify-center text-[#8A4C07] shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-[#8A4C07]">
                Safety Threshold Warning: {portfolioMetrics.lowStockCount} item(s) running low
              </h4>
              <p className="text-xs text-[#767B70]">
                {isFarmer
                  ? 'Harvest yield is almost depleted. Consider harvesting new lots or adjusting safety thresholds.'
                  : 'Warehouse stock is below reorder points. Consider placing purchase orders with farmers soon.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('low_stock')}
            className="text-xs font-semibold bg-[#8A4C07] text-white px-3 py-1.5 rounded-lg hover:bg-[#703D05] transition-colors shrink-0 cursor-pointer"
          >
            Show Low Stock
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-[#E8E7DF] space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          {/* Search */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-[#767B70] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by crop, lot reference, warehouse location, notes..."
              className="w-full bg-[#FAF9F5] border border-[#E8E7DF] rounded-xl pl-9.5 pr-4 py-2 text-xs text-[#2F332C] placeholder-[#767B70] focus:outline-hidden focus:border-[#2D452B] focus:ring-1 focus:ring-[#2D452B]"
            />
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1 bg-[#FAF9F5] p-1 rounded-xl border border-[#E8E7DF] shrink-0 self-stretch sm:self-auto overflow-x-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === 'all'
                  ? 'bg-[#2D452B] text-white shadow-xs'
                  : 'text-[#767B70] hover:text-[#2F332C]'
              }`}
            >
              All Lots ({userStock.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('in_storage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === 'in_storage'
                  ? 'bg-[#186F43] text-white shadow-xs'
                  : 'text-[#767B70] hover:text-[#2F332C]'
              }`}
            >
              In Storage
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('low_stock')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === 'low_stock'
                  ? 'bg-[#8A4C07] text-white shadow-xs'
                  : 'text-[#767B70] hover:text-[#2F332C]'
              }`}
            >
              Low Stock {portfolioMetrics.lowStockCount > 0 && `(${portfolioMetrics.lowStockCount})`}
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('reserved')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === 'reserved'
                  ? 'bg-[#2D452B] text-white shadow-xs'
                  : 'text-[#767B70] hover:text-[#2F332C]'
              }`}
            >
              Reserved
            </button>
          </div>

          {/* View toggle */}
          <div className="hidden sm:flex items-center gap-1 bg-[#FAF9F5] p-1 rounded-xl border border-[#E8E7DF]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white shadow-xs text-[#2D452B]'
                  : 'text-[#767B70] hover:text-[#2F332C]'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white shadow-xs text-[#2D452B]'
                  : 'text-[#767B70] hover:text-[#2F332C]'
              }`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 text-xs">
          <span className="text-[11px] text-[#767B70] font-medium mr-1 shrink-0 flex items-center gap-1">
            <Filter className="w-3 h-3" /> Category:
          </span>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#2D452B] text-white'
                  : 'bg-[#FAF9F5] text-[#767B70] hover:bg-[#E8E7DF]/60 hover:text-[#2F332C]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Stock Items List or Empty State */}
      {filteredStock.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-[#E8E7DF] space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FAF9F5] border border-[#E8E7DF] flex items-center justify-center text-2xl">
            📦
          </div>
          <h3 className="text-base font-bold text-[#2D452B]">
            No Stock Records Found
          </h3>
          <p className="text-xs text-[#767B70] max-w-sm mx-auto">
            {searchQuery || selectedCategory !== 'All' || statusFilter !== 'all'
              ? 'No items match your active search filters. Try clearing filters or reset query.'
              : isFarmer
              ? 'You have not recorded any harvested produce yet. Add your farm lots to manage storage.'
              : 'You have not recorded any commercial inventory yet. Log your purchased commodity lots.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setStatusFilter('all');
              if (userStock.length === 0) {
                if (isFarmer) {
                  setEditingItem(null);
                  setIsFormOpen(true);
                }
              }
            }}
            className="mt-2 bg-[#2D452B] text-white px-4 py-2 rounded-xl text-xs font-semibold hover:bg-[#4A6B42] transition-colors cursor-pointer"
          >
            {userStock.length === 0 ? (isFarmer ? 'Record First Lot' : 'No Records Yet') : 'Clear Filters'}
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* Grid Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStock.map((item) => {
            const crop = cropMap.get(item.cropId);
            const livePrice = getCropLatestPrice(item.cropId);
            const estimatedValue = item.quantity * livePrice;
            const isLowStock =
              item.status === 'low_stock' ||
              (item.minThreshold !== undefined &&
                item.minThreshold !== null &&
                item.quantity <= item.minThreshold);

            const initial = item.initialQuantity || item.quantity;
            const percentRemaining = initial > 0 ? Math.min(100, Math.round((item.quantity / initial) * 100)) : 100;

            const cost = item.costPerUnit;
            const diffPerUnit = cost ? livePrice - cost : null;

            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl p-5 border transition-all flex flex-col justify-between hover:shadow-md ${
                  isLowStock ? 'border-[#8A4C07]/40 ring-1 ring-[#8A4C07]/20' : 'border-[#E8E7DF]'
                }`}
              >
                <div>
                  {/* Top Bar: Lot & Status */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-mono font-medium text-[#767B70] bg-[#FAF9F5] px-2 py-0.5 rounded-md border border-[#E8E7DF]">
                      {item.lotNumber || 'LOT-REF'}
                    </span>

                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        isLowStock
                          ? 'bg-[#8A4C07]/15 text-[#8A4C07]'
                          : item.status === 'reserved'
                          ? 'bg-[#2D452B]/10 text-[#2D452B]'
                          : 'bg-[#186F43]/15 text-[#186F43]'
                      }`}
                    >
                      {isLowStock ? 'Low Stock' : item.status === 'reserved' ? 'Reserved' : 'In Storage'}
                    </span>
                  </div>

                  {/* Crop Header */}
                  <div className="flex items-start gap-3 mb-4">
                    <div className="text-2xl p-2.5 rounded-xl bg-[#FAF9F5] border border-[#E8E7DF] shrink-0">
                      {crop?.symbol || '🌱'}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-base text-[#2D452B] truncate">
                        {crop?.name || item.cropId}
                      </h4>
                      {crop?.sindhiName && (
                        <p className="text-xs text-[#4A6B42] font-semibold font-sindhi">
                          {crop.sindhiName}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-semibold text-[#767B70] bg-[#FAF9F5] px-1.5 py-0.5 rounded border border-[#E8E7DF]">
                          {item.grade}
                        </span>
                        <span className="text-[10px] text-[#767B70]">{crop?.category}</span>
                      </div>
                    </div>
                  </div>

                  {/* Stock Quantity Gauge */}
                  <div className="bg-[#FAF9F5] p-3.5 rounded-xl border border-[#E8E7DF] mb-3.5 space-y-2">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-[#767B70]">Current Stock</span>
                      <span className="text-lg font-bold text-[#2F332C] tabular-nums">
                        {item.quantity}{' '}
                        <span className="text-xs font-normal text-[#767B70]">{item.unit}</span>
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="w-full bg-[#E8E7DF] h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isLowStock
                            ? 'bg-[#8A4C07]'
                            : percentRemaining < 30
                            ? 'bg-[#8A4C07]'
                            : 'bg-[#186F43]'
                        }`}
                        style={{ width: `${percentRemaining}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-[#767B70]">
                      <span>{percentRemaining}% remaining</span>
                      {item.minThreshold !== undefined && item.minThreshold !== null && (
                        <span>Threshold: {item.minThreshold}</span>
                      )}
                    </div>
                  </div>

                  {/* Financial valuation & Mandi comparison */}
                  <div className="grid grid-cols-2 gap-2 text-xs mb-3.5">
                    <div className="bg-[#FAF9F5] p-2.5 rounded-xl border border-[#E8E7DF]">
                      <span className="text-[10px] text-[#767B70] block">Estimated Value</span>
                      <span className="font-bold text-[#2D452B] tabular-nums">
                        {formatPKR(estimatedValue)}
                      </span>
                    </div>

                    <div className="bg-[#FAF9F5] p-2.5 rounded-xl border border-[#E8E7DF]">
                      <span className="text-[10px] text-[#767B70] block">Live Mandi Price</span>
                      <div className="flex items-center gap-1 font-semibold text-[#2F332C] tabular-nums">
                        <span>{formatPKR(livePrice)}</span>
                        {diffPerUnit !== null && (
                          <span
                            className={`text-[9px] font-bold ${
                              diffPerUnit >= 0 ? 'text-[#186F43]' : 'text-[#A32418]'
                            }`}
                          >
                            ({diffPerUnit >= 0 ? '+' : ''}
                            {diffPerUnit.toFixed(0)})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Storage Location & Stored Date */}
                  <div className="space-y-1.5 text-xs text-[#767B70] mb-4">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#767B70] shrink-0" />
                      <span className="truncate">{item.storageLocation}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#767B70] shrink-0" />
                      <span>{isFarmer ? 'Stored:' : 'Received:'} {formatDate(item.storedDate)}</span>
                    </div>
                    {item.notes && (
                      <p className="text-[11px] text-[#767B70] italic line-clamp-2 bg-[#FAF9F5] p-2 rounded-lg border border-[#E8E7DF]/70">
                        "{item.notes}"
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Actions — FR-01: farmer-only mutations, buyers view-only */}
                <div className="pt-3 border-t border-[#E8E7DF] flex items-center justify-between gap-1.5">
                  {isFarmer ? (
                    <>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setAdjustingItem(item)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E8E7DF] text-xs font-semibold text-[#2F332C] hover:bg-[#FAF9F5] flex items-center gap-1 transition-colors cursor-pointer"
                          title="Quick Adjust Quantity (+/-)"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5 text-[#4A6B42]" />
                          <span>Adjust</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setIsFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-[#767B70] hover:text-[#2F332C] hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                          title="Edit Stock Item"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingItem(item)}
                          className="p-1.5 rounded-lg text-[#767B70] hover:text-[#A32418] hover:bg-[#A32418]/10 transition-colors cursor-pointer"
                          title="Delete Stock Record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Primary Contextual Action */}
                      <button
                        type="button"
                        onClick={() => onConvertToListing && onConvertToListing(item)}
                        className="bg-[#2D452B] hover:bg-[#4A6B42] text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                        title="Publish Produce directly to Sindh Mandi Marketplace"
                      >
                        <Store className="w-3.5 h-3.5" />
                        <span>List on Market</span>
                      </button>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#767B70] bg-[#FAF9F5] px-2 py-1 rounded-md border border-[#E8E7DF]">
                      <ShieldCheck className="w-3 h-3 text-[#4A6B42]" />
                      <span>View only — stock managed by farmers</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="bg-white rounded-2xl border border-[#E8E7DF] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F5] text-[#767B70] font-semibold border-b border-[#E8E7DF]">
                <tr>
                  <th className="py-3 px-4">Commodity / Lot</th>
                  <th className="py-3 px-4">Storage Facility</th>
                  <th className="py-3 px-4">Quantity on Hand</th>
                  <th className="py-3 px-4">Grade</th>
                  <th className="py-3 px-4">Est. Valuation</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E7DF]">
                {filteredStock.map((item) => {
                  const crop = cropMap.get(item.cropId);
                  const livePrice = getCropLatestPrice(item.cropId);
                  const estimatedValue = item.quantity * livePrice;
                  const isLowStock =
                    item.status === 'low_stock' ||
                    (item.minThreshold !== undefined &&
                      item.minThreshold !== null &&
                      item.quantity <= item.minThreshold);

                  return (
                    <tr key={item.id} className="hover:bg-[#FAF9F5]/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{crop?.symbol || '🌱'}</span>
                          <div>
                            <div className="font-bold text-[#2D452B]">{crop?.name || item.cropId}</div>
                            <div className="text-[11px] text-[#767B70] font-mono">
                              {item.lotNumber || 'LOT'} · {formatDate(item.storedDate)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#767B70]">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[180px]">{item.storageLocation}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#2F332C] tabular-nums">
                        {item.quantity}{' '}
                        <span className="text-[11px] font-normal text-[#767B70]">{item.unit}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="bg-[#FAF9F5] px-2 py-0.5 rounded border border-[#E8E7DF] font-medium text-[#767B70]">
                          {item.grade}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#2D452B] tabular-nums">
                        {formatPKR(estimatedValue)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            isLowStock
                              ? 'bg-[#8A4C07]/15 text-[#8A4C07]'
                              : item.status === 'reserved'
                              ? 'bg-[#2D452B]/10 text-[#2D452B]'
                              : 'bg-[#186F43]/15 text-[#186F43]'
                          }`}
                        >
                          {isLowStock ? 'Low Stock' : item.status === 'reserved' ? 'Reserved' : 'In Storage'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {isFarmer ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAdjustingItem(item)}
                              className="px-2 py-1 rounded-lg border border-[#E8E7DF] text-[11px] font-semibold text-[#2F332C] hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                            >
                              Adjust
                            </button>
                            {onConvertToListing && (
                              <button
                                type="button"
                                onClick={() => onConvertToListing(item)}
                                className="px-2 py-1 rounded-lg bg-[#2D452B] hover:bg-[#4A6B42] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                List
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setIsFormOpen(true);
                              }}
                              className="p-1 rounded-lg text-[#767B70] hover:text-[#2F332C] hover:bg-[#FAF9F5] transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingItem(item)}
                              className="p-1 rounded-lg text-[#767B70] hover:text-[#A32418] hover:bg-[#A32418]/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#767B70] bg-[#FAF9F5] px-2 py-1 rounded-md border border-[#E8E7DF]">
                            <ShieldCheck className="w-3 h-3 text-[#4A6B42]" />
                            <span>View only</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stock Form Modal (Add / Edit) */}
      <StockFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleFormSubmit}
        initialData={editingItem}
        crops={crops}
        currentUser={currentUser}
      />

      {/* Quick Adjust Modal */}
      <StockAdjustModal
        isOpen={Boolean(adjustingItem)}
        onClose={() => setAdjustingItem(null)}
        stockItem={adjustingItem}
        crop={adjustingItem ? cropMap.get(adjustingItem.cropId) : undefined}
        currentUser={currentUser}
        onAdjust={onAdjustStockQuantity}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingItem)}
        title="Remove Stock Item"
        message={`Are you sure you want to remove ${
          deletingItem ? cropMap.get(deletingItem.cropId)?.name || 'this stock item' : 'this item'
        } (${deletingItem?.lotNumber || 'Batch'}) from your inventory? This cannot be undone.`}
        confirmLabel="Remove Stock"
        cancelLabel="Cancel"
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingItem(null)}
      />
    </div>
  );
};
