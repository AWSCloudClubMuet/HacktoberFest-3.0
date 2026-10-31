import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { Prisma } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import prisma from '../lib/prisma';
import { authenticate, requireRole } from '../middleware/auth';
import {
  CreateStockItemSchema,
  UpdateStockItemSchema,
  AdjustStockSchema,
  StockQuerySchema,
} from '../lib/validation';
import { notFoundError, forbiddenError, validationError } from '../lib/errors';
import { deriveStockStatus, validateAdjustment, buildAdjustmentNote } from '../lib/stockLogic';

const router = Router();

// Stock endpoints: rate-limit mutations more strictly than reads
const stockMutationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { success: false, message: 'Too many stock operations, please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// All stock routes require authentication
router.use(authenticate);

const GRADE_MAP: Record<string, 'GradeA' | 'GradeB' | 'ExportQuality' | 'Standard'> = {
  'Grade A': 'GradeA',
  'Grade B': 'GradeB',
  'Export Quality': 'ExportQuality',
  Standard: 'Standard',
  GradeA: 'GradeA',
  GradeB: 'GradeB',
  ExportQuality: 'ExportQuality',
};

const GRADE_DISPLAY: Record<string, string> = {
  GradeA: 'Grade A',
  GradeB: 'Grade B',
  ExportQuality: 'Export Quality',
  Standard: 'Standard',
};

function formatStockItem(item: {
  id: string;
  userId: string;
  cropId: string;
  quantity: Decimal;
  initialQuantity: Decimal | null;
  unit: string;
  grade: string;
  storageLocation: string;
  storedDate: Date;
  costPerUnit: Decimal | null;
  minThreshold: Decimal | null;
  status: string;
  lotNumber: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  crop?: { name: string; sindhiName?: string | null; symbol?: string; unit?: string } | null;
}) {
  return {
    id: item.id,
    userId: item.userId,
    cropId: item.cropId,
    quantity: Number(item.quantity),
    initialQuantity: item.initialQuantity ? Number(item.initialQuantity) : Number(item.quantity),
    unit: item.unit,
    grade: GRADE_DISPLAY[item.grade] ?? item.grade,
    storageLocation: item.storageLocation,
    storedDate: item.storedDate.toISOString().split('T')[0],
    costPerUnit: item.costPerUnit ? Number(item.costPerUnit) : undefined,
    minThreshold: item.minThreshold ? Number(item.minThreshold) : undefined,
    status: item.status,
    lotNumber: item.lotNumber || undefined,
    notes: item.notes || undefined,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
    crop: item.crop ? {
      name: item.crop.name,
      sindhiName: item.crop.sindhiName,
      symbol: item.crop.symbol,
      unit: item.crop.unit,
    } : undefined,
  };
}

// ── GET /api/v1/stock ─────────────────────────────────────────
// Authenticated users may only list their OWN stock records.
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = StockQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw validationError('Invalid query parameters', parsed.error.issues);
    }

    const { userId, cropId } = parsed.data;
    const requesterId = req.user!.userId;

    // IDOR guard: a userId filter that differs from the requester is rejected
    if (userId && userId !== requesterId) {
      throw forbiddenError('You can only view your own stock records');
    }

    const where: Prisma.StockItemWhereInput = { userId: requesterId };
    if (cropId) where.cropId = cropId;

    const items = await prisma.stockItem.findMany({
      where,
      include: {
        crop: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: items.map(formatStockItem),
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/stock/:id ─────────────────────────────────────
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const item = await prisma.stockItem.findUnique({
      where: { id },
      include: { crop: true },
    });

    if (!item) {
      throw notFoundError('StockItem', id);
    }
    if (item.userId !== req.user!.userId) {
      throw forbiddenError('You can only view your own stock records');
    }

    res.json({
      success: true,
      data: formatStockItem(item),
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/stock ────────────────────────────────────────
// Stock management is farmer-only per PRD FR-08.
router.post('/', stockMutationLimiter, requireRole('farmer'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = CreateStockItemSchema.safeParse(req.body);
    if (!parsed.success) {
      throw validationError('Invalid stock item data', parsed.error.issues);
    }

    const {
      cropId,
      quantity,
      initialQuantity,
      unit,
      grade,
      storageLocation,
      storedDate,
      costPerUnit,
      minThreshold,
      status,
      lotNumber,
      notes,
    } = parsed.data;

    // Verify crop exists
    const crop = await prisma.crop.findUnique({ where: { id: cropId } });
    if (!crop) {
      throw notFoundError('Crop', cropId);
    }

    const mappedGrade = GRADE_MAP[grade] ?? 'Standard';
    const computedStatus = deriveStockStatus(
      quantity,
      minThreshold ?? null,
      status
    );

    const created = await prisma.stockItem.create({
      data: {
        userId: req.user!.userId,
        cropId,
        quantity: new Decimal(quantity),
        initialQuantity: initialQuantity ? new Decimal(initialQuantity) : new Decimal(quantity),
        unit: unit || crop.unit,
        grade: mappedGrade,
        storageLocation,
        storedDate: storedDate ? new Date(storedDate) : new Date(),
        costPerUnit: costPerUnit !== undefined ? new Decimal(costPerUnit) : null,
        minThreshold: minThreshold !== undefined ? new Decimal(minThreshold) : null,
        status: computedStatus as any,
        lotNumber: lotNumber || `LOT-${cropId.replace('crop-', '').toUpperCase()}-${Date.now().toString().slice(-4)}`,
        notes,
      },
      include: { crop: true },
    });

    res.status(201).json({
      success: true,
      data: formatStockItem(created),
    });
  } catch (err) {
    next(err);
  }
});

// ── PATCH /api/v1/stock/:id ───────────────────────────────────
router.patch('/:id', stockMutationLimiter, requireRole('farmer'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const item = await prisma.stockItem.findUnique({ where: { id } });
    if (!item) {
      throw notFoundError('StockItem', id);
    }

    // IDOR guard: only the owner may mutate
    if (item.userId !== req.user!.userId) {
      throw forbiddenError('You can only edit your own stock items');
    }

    const parsed = UpdateStockItemSchema.safeParse(req.body);
    if (!parsed.success) {
      throw validationError('Invalid update data', parsed.error.issues);
    }

    const d = parsed.data;
    const data: Prisma.StockItemUpdateInput = {};

    const nextQuantity = d.quantity !== undefined ? d.quantity : Number(item.quantity);
    const nextThreshold = d.minThreshold !== undefined
      ? d.minThreshold
      : (item.minThreshold ? Number(item.minThreshold) : null);

    if (d.quantity !== undefined) {
      data.quantity = new Decimal(d.quantity);
    }
    if (d.initialQuantity !== undefined) data.initialQuantity = new Decimal(d.initialQuantity);
    if (d.unit !== undefined) data.unit = d.unit;
    if (d.grade !== undefined) data.grade = GRADE_MAP[d.grade] ?? 'Standard';
    if (d.storageLocation !== undefined) data.storageLocation = d.storageLocation;
    if (d.storedDate !== undefined) data.storedDate = new Date(d.storedDate);
    if (d.costPerUnit !== undefined) data.costPerUnit = new Decimal(d.costPerUnit);
    if (d.minThreshold !== undefined) data.minThreshold = new Decimal(d.minThreshold);
    if (d.lotNumber !== undefined) data.lotNumber = d.lotNumber;
    if (d.notes !== undefined) data.notes = d.notes;

    // Automatic status transitions (FR-08): recalculate whenever quantity
    // or threshold changes; explicit status only applies otherwise.
    const quantityOrThresholdChanged = d.quantity !== undefined || d.minThreshold !== undefined;
    if (quantityOrThresholdChanged) {
      data.status = deriveStockStatus(
        nextQuantity,
        nextThreshold,
        item.status
      ) as any;
    } else if (d.status !== undefined) {
      data.status = d.status as any;
    }

    const updated = await prisma.stockItem.update({
      where: { id },
      data,
      include: { crop: true },
    });

    res.json({
      success: true,
      data: formatStockItem(updated),
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/stock/:id/adjust ─────────────────────────────
// Manual quantity adjustment with a persisted audit trail (FR-08).
router.post('/:id/adjust', stockMutationLimiter, requireRole('farmer'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const item = await prisma.stockItem.findUnique({ where: { id } });
    if (!item) {
      throw notFoundError('StockItem', id);
    }

    // IDOR guard: only the owner may adjust
    if (item.userId !== req.user!.userId) {
      throw forbiddenError('You can only adjust your own stock items');
    }

    const parsed = AdjustStockSchema.safeParse(req.body);
    if (!parsed.success) {
      throw validationError('Invalid adjustment payload', parsed.error.issues);
    }

    const { delta, reason, notes } = parsed.data;
    const currentQty = Number(item.quantity);
    const threshold = item.minThreshold ? Number(item.minThreshold) : null;

    // Reject adjustments that would drive stock negative
    const adjustment = validateAdjustment(currentQty, delta, threshold, item.status);
    if (adjustment.error) {
      throw validationError(adjustment.error);
    }

    const newQty = adjustment.newQuantity!;
    const newStatus = adjustment.newStatus!;
    const appendNote = buildAdjustmentNote(delta, reason, notes);
    const finalNotes = item.notes ? `${item.notes}\n${appendNote}` : appendNote;

    const [updated] = await prisma.$transaction([
      prisma.stockItem.update({
        where: { id },
        data: {
          quantity: new Decimal(newQty),
          status: newStatus as any,
          notes: finalNotes,
        },
        include: { crop: true },
      }),
      // Persist audit-trail entry for the manual adjustment
      prisma.stockAdjustment.create({
        data: {
          stockItemId: id,
          userId: req.user!.userId,
          changeAmount: new Decimal(delta),
          newQuantity: new Decimal(newQty),
          reason,
          notes: notes || null,
        },
      }),
    ]);

    res.json({
      success: true,
      data: formatStockItem(updated),
    });
  } catch (err) {
    next(err);
  }
});

// ── DELETE /api/v1/stock/:id ──────────────────────────────────
router.delete('/:id', stockMutationLimiter, requireRole('farmer'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id as string;
    const item = await prisma.stockItem.findUnique({ where: { id } });
    if (!item) {
      throw notFoundError('StockItem', id);
    }

    // IDOR guard: only the owner may delete
    if (item.userId !== req.user!.userId) {
      throw forbiddenError('You can only delete your own stock items');
    }

    await prisma.stockItem.delete({ where: { id } });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
