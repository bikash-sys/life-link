import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, requireAuth, requireRoles } from '../middleware/auth.middleware.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors/appError.js';
import {
  googleSheetsService,
  parseGoogleSheetUrl,
  SheetColumnMapping,
} from '../services/googleSheets.service.js';
import { geocodeAddress } from '../services/geocoding.service.js';
import { userRepository } from '../repositories/user.repository.js';

const router = Router();

const previewSchema = z.object({
  sheetUrl: z.string().trim().min(1, 'Google Sheets URL is required').max(500),
  mapping: z.record(z.string(), z.unknown()).optional(),
});

const geocodeSchema = z.object({
  address: z.string().trim().min(2).max(255),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
});

const updateMyFacilitySchema = z.object({
  sheetUrl: z.string().trim().min(1).max(500).optional(),
  sheetMapping: z.record(z.string(), z.unknown()).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  address: z.string().trim().min(3).max(255).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  state: z.string().trim().min(1).max(100).optional(),
});

const BLOOD_TEMPLATE_CSV = [
  'blood_group,component,available_units,expiry_date,batch_number,last_updated',
  'O+,WHOLE_BLOOD,12,2026-12-31,BATCH-O-001,2026-04-01',
  'A+,PRBC,8,2026-11-15,BATCH-A-002,2026-04-01',
].join('\n');

const MEDICINE_TEMPLATE_CSV = [
  'medicine_name,generic_name,strength,dosage_form,quantity_available,unit,expiry_date,batch_number,last_updated',
  'Paracetamol,Acetaminophen,500mg,TABLET,200,tablets,2027-06-30,MED-001,2026-04-01',
  'Amoxicillin,Amoxicillin,250mg,CAPSULE,120,capsules,2027-03-15,MED-002,2026-04-01',
].join('\n');

/**
 * GET /api/sheets/template
 * Returns standard LifeLink Google Sheets templates for Blood Inventory and Medicine Inventory.
 */
router.get('/template', (req: Request, res: Response) => {
  const format = req.query.format === 'csv' ? 'csv' : 'json';
  const type = req.query.type === 'medicine' ? 'medicine' : 'blood';

  if (format === 'csv') {
    const csv = type === 'medicine' ? MEDICINE_TEMPLATE_CSV : BLOOD_TEMPLATE_CSV;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="lifelink_${type}_inventory_template.csv"`
    );
    res.status(200).send(csv);
    return;
  }

  res.status(200).json({
    status: 'success',
    data: {
      instructions: [
        'Create a Google Sheet with two tabs named "Blood Inventory" and "Medicine Inventory" (or use a single tab with standard headers).',
        'Set sharing to "Anyone with the link" -> "Viewer".',
        'Paste the spreadsheet link during hospital registration and click Validate & Preview.',
      ],
      bloodHeaders: ['blood_group', 'component', 'available_units', 'expiry_date', 'batch_number', 'last_updated'],
      medicineHeaders: [
        'medicine_name',
        'generic_name',
        'strength',
        'dosage_form',
        'quantity_available',
        'unit',
        'expiry_date',
        'batch_number',
        'last_updated',
      ],
      bloodCsv: BLOOD_TEMPLATE_CSV,
      medicineCsv: MEDICINE_TEMPLATE_CSV,
    },
  });
});

/**
 * POST /api/sheets/preview
 * Server-side SSRF-safe preview and validation of a public Google Sheets link.
 */
router.post('/preview', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = previewSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequestError(parsed.error.issues.map((i) => i.message).join('; '));
    }

    const result = await googleSheetsService.previewSheet(
      parsed.data.sheetUrl,
      parsed.data.mapping as SheetColumnMapping | undefined
    );

    res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/sheets/geocode
 * Geocodes an address to suggest latitude/longitude for hospital registration/profile.
 */
router.post('/geocode', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = geocodeSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequestError(parsed.error.issues.map((i) => i.message).join('; '));
    }

    const coords = await geocodeAddress(parsed.data);
    res.status(200).json({
      status: 'success',
      data: coords,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/sheets/my-facility
 * Returns the authenticated hospital's facility sheet sync status and location metadata.
 */
router.get(
  '/my-facility',
  authenticate,
  requireAuth,
  requireRoles('HOSPITAL'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userRepository.findById(req.user!.id);
      if (!user) throw new NotFoundError('Hospital user not found');

      if (!user.facilityId) {
        res.status(200).json({
          status: 'success',
          data: {
            facilityId: null,
            sheetUrl: user.sheetUrl ?? null,
            sheetId: user.sheetId ?? null,
            sheetMapping: user.sheetMapping ?? null,
            syncStatus: user.sheetUrl ? 'PENDING' : 'NOT_LINKED',
            lastSyncAt: null,
            lastSuccessfulSyncAt: null,
            lastSyncError: null,
            isStale: false,
            latitude: user.latitude ?? null,
            longitude: user.longitude ?? null,
            address: user.address ?? null,
          },
        });
        return;
      }

      if (process.env.STORAGE_DRIVER === 'postgres') {
        const { getPrismaClient } = await import('../db/prisma.js');
        const prisma = getPrismaClient();
        const facility = await prisma.facility.findUnique({ where: { id: user.facilityId } });
        if (!facility) throw new NotFoundError('Linked facility not found');

        res.status(200).json({
          status: 'success',
          data: {
            facilityId: facility.id,
            name: facility.name,
            address: facility.address,
            city: facility.city,
            state: facility.state,
            latitude: facility.latitude,
            longitude: facility.longitude,
            sheetUrl: facility.sheetUrl,
            sheetId: facility.sheetId,
            sheetMapping: facility.sheetMapping,
            syncStatus: facility.syncStatus,
            lastSyncAt: facility.lastSyncAt,
            lastSuccessfulSyncAt: facility.lastSuccessfulSyncAt,
            lastSyncError: facility.lastSyncError,
            isStale: facility.isStale,
          },
        });
        return;
      }

      res.status(200).json({
        status: 'success',
        data: {
          facilityId: user.facilityId,
          sheetUrl: user.sheetUrl ?? null,
          sheetId: user.sheetId ?? null,
          sheetMapping: user.sheetMapping ?? null,
          syncStatus: user.sheetUrl ? 'PENDING' : 'NOT_LINKED',
          lastSyncAt: null,
          lastSuccessfulSyncAt: null,
          lastSyncError: null,
          isStale: false,
          latitude: user.latitude ?? null,
          longitude: user.longitude ?? null,
          address: user.address ?? null,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * PATCH /api/sheets/my-facility
 * Updates the authenticated hospital's Google Sheets URL/mapping or location coordinates.
 */
router.patch(
  '/my-facility',
  authenticate,
  requireAuth,
  requireRoles('HOSPITAL'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = updateMyFacilitySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new BadRequestError(parsed.error.issues.map((i) => i.message).join('; '));
      }

      const user = await userRepository.findById(req.user!.id);
      if (!user) throw new NotFoundError('Hospital user not found');
      if (user.approvalStatus !== 'APPROVED') {
        throw new ForbiddenError('Hospital account must be approved before updating facility settings');
      }

      let sheetUrl = user.sheetUrl ?? null;
      let sheetId = user.sheetId ?? null;
      if (parsed.data.sheetUrl !== undefined) {
        const parsedUrl = parseGoogleSheetUrl(parsed.data.sheetUrl);
        sheetUrl = parsedUrl.normalizedUrl;
        sheetId = parsedUrl.sheetId;
      }

      const userUpdates: any = {};
      if (parsed.data.sheetUrl !== undefined) {
        userUpdates.sheetUrl = sheetUrl;
        userUpdates.sheetId = sheetId;
      }
      if (parsed.data.sheetMapping !== undefined) {
        userUpdates.sheetMapping = parsed.data.sheetMapping;
      }
      if (parsed.data.latitude !== undefined) userUpdates.latitude = parsed.data.latitude;
      if (parsed.data.longitude !== undefined) userUpdates.longitude = parsed.data.longitude;
      if (parsed.data.address !== undefined) userUpdates.address = parsed.data.address;

      await userRepository.update(user.id, userUpdates);

      let syncResult: any = null;
      if (process.env.STORAGE_DRIVER === 'postgres' && user.facilityId) {
        const { getPrismaClient } = await import('../db/prisma.js');
        const prisma = getPrismaClient();
        await prisma.facility.update({
          where: { id: user.facilityId },
          data: {
            ...(parsed.data.sheetUrl !== undefined ? { sheetUrl, sheetId } : {}),
            ...(parsed.data.sheetMapping !== undefined
              ? { sheetMapping: (parsed.data.sheetMapping as any) ?? undefined }
              : {}),
            ...(parsed.data.latitude !== undefined ? { latitude: parsed.data.latitude } : {}),
            ...(parsed.data.longitude !== undefined ? { longitude: parsed.data.longitude } : {}),
            ...(parsed.data.address !== undefined ? { address: parsed.data.address } : {}),
            ...(parsed.data.city !== undefined ? { city: parsed.data.city } : {}),
            ...(parsed.data.state !== undefined ? { state: parsed.data.state } : {}),
          },
        });

        if (parsed.data.sheetUrl !== undefined || parsed.data.sheetMapping !== undefined) {
          syncResult = await googleSheetsService.syncFacilityFromSheet(user.facilityId);
        }
      }

      res.status(200).json({
        status: 'success',
        data: {
          updated: true,
          syncResult,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/sheets/my-facility/sync
 * Manually triggers a Google Sheets sync for the authenticated hospital's own facility.
 */
router.post(
  '/my-facility/sync',
  authenticate,
  requireAuth,
  requireRoles('HOSPITAL'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userRepository.findById(req.user!.id);
      if (!user) throw new NotFoundError('Hospital user not found');
      if (user.approvalStatus !== 'APPROVED' || !user.facilityId) {
        throw new ForbiddenError('Approved hospital with a linked facility is required to sync');
      }

      const result = await googleSheetsService.syncFacilityFromSheet(user.facilityId);
      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
