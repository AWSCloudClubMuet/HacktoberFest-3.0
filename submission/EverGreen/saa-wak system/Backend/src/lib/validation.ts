// ============================================================
// Zod validation schemas for all API request bodies
// All free-text fields are sanitized against XSS on input
// ============================================================
import { z } from 'zod';
import { sanitizeText } from './sanitize';

/** Sanitizes a string field against XSS (script tags, event handlers, js: URLs). */
const cleanText = (max = 4000) => z.string().max(max).transform((v) => sanitizeText(v));
const cleanShort = (max = 200) => z.string().max(max).transform((v) => sanitizeText(v));

// ── Auth ──────────────────────────────────────────────────
export const RegisterSchema = z.object({
  email: z.string().email('Valid email required'),
  displayName: z.string().min(2, 'Display name must be at least 2 characters').max(80),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['farmer', 'buyer']),
  district: z.string().min(2).max(80),
  phone: z.string().optional(),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// ── Listings ─────────────────────────────────────────────
export const CreateListingSchema = z.object({
  cropId: z.string().min(1, 'Crop is required'),
  marketId: z.string().min(1, 'Market is required'),
  quantity: z.number().positive('Quantity must be > 0'),
  unit: z.string().min(1).max(60),
  grade: z.enum(['GradeA', 'GradeB', 'ExportQuality', 'Standard']),
  askingPricePerUnit: z.number().positive('Price must be positive'),
  district: z.string().min(1).max(80),
  description: cleanText(1000).optional(),
  contactMethod: cleanShort(200).optional(),
  status: z.enum(['available', 'reserved', 'sold']).default('available'),
});

export const UpdateListingSchema = CreateListingSchema.partial();

// ── Alerts ───────────────────────────────────────────────
export const CreateAlertSchema = z.object({
  cropId: z.string().min(1, 'Crop is required'),
  marketId: z.string().min(1, 'Market is required'),
  condition: z.enum(['above', 'below']),
  targetPrice: z.number().positive('Target price must be positive'),
  isEnabled: z.boolean().default(true),
});

export const UpdateAlertSchema = z.object({
  isEnabled: z.boolean().optional(),
  targetPrice: z.number().positive().optional(),
  condition: z.enum(['above', 'below']).optional(),
});

// ── Messages ─────────────────────────────────────────────
export const SendMessageSchema = z.object({
  text: cleanText(4000).refine((v) => v.length > 0, 'Message cannot be empty'),
});

export const CreateConversationSchema = z.object({
  recipientId: z.string().min(1),
  listingId: z.string().optional(),
  initialMessage: z.string().min(1).max(4000).optional(),
});

// ── AI ───────────────────────────────────────────────────
export const AiQuerySchema = z.object({
  message: cleanText(2000).refine((v) => v.length > 0, 'Message cannot be empty'),
  language: z.enum(['en', 'ur']).optional(),
  context: z
    .object({
      cropId: z.string().optional(),
      marketId: z.string().optional(),
      listingId: z.string().optional(),
    })
    .optional(),
});

// ── Query helpers ─────────────────────────────────────────
export const PriceQuerySchema = z.object({
  cropId: z.string().optional(),
  marketId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(500).default(100),
});

export const ListingQuerySchema = z.object({
  cropId: z.string().optional(),
  marketId: z.string().optional(),
  district: z.string().optional(),
  status: z.enum(['available', 'reserved', 'sold']).optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  sortBy: z.enum(['createdAt', 'askingPricePerUnit', 'quantity']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ── Stock ─────────────────────────────────────────────────
export const CreateStockItemSchema = z.object({
  cropId: z.string().min(1, 'Crop is required'),
  quantity: z.number().positive('Quantity must be > 0'),
  initialQuantity: z.number().positive().optional(),
  unit: z.string().max(60).default('PKR per 40 kg'),
  grade: z.enum(['GradeA', 'GradeB', 'ExportQuality', 'Standard']).default('Standard'),
  storageLocation: cleanText(200).refine((v) => v.length > 0, 'Storage location is required'),
  storedDate: z.string().optional(),
  costPerUnit: z.number().nonnegative().optional(),
  minThreshold: z.number().nonnegative().optional(),
  status: z.enum(['in_storage', 'low_stock', 'reserved', 'dispatched']).default('in_storage'),
  lotNumber: cleanShort(60).optional(),
  notes: cleanText(1000).optional(),
});

export const UpdateStockItemSchema = CreateStockItemSchema.partial();

export const StockQuerySchema = z.object({
  userId: z.string().optional(),
  cropId: z.string().optional(),
});

export const AdjustStockSchema = z.object({
  delta: z.number().finite('Delta must be a finite number'),
  reason: z
    .enum(['harvest_arrival', 'procurement', 'sale', 'dispatch', 'spoilage_loss', 'correction'])
    .default('correction'),
  notes: cleanText(500).optional(),
});

