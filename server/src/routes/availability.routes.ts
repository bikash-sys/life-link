import { Router, Request, Response, NextFunction } from 'express';
import { MatchingService } from '../services/matching.service.js';
import { bloodMatchQuerySchema, medicineMatchQuerySchema } from '../validators/request.validator.js';
import { googleSheetsService } from '../services/googleSheets.service.js';

const router = Router();
const matchingService = new MatchingService();

async function refreshLinkedSheetsForSearch(): Promise<void> {
  if (process.env.STORAGE_DRIVER !== 'postgres' || process.env.NODE_ENV === 'test') {
    return;
  }
  try {
    const { getPrismaClient } = await import('../db/prisma.js');
    const prisma = getPrismaClient();
    const linked = await prisma.facility.findMany({
      where: { isVerified: true, sheetUrl: { not: null } },
      select: { id: true },
    });
    if (linked.length === 0) return;

    await Promise.race([
      Promise.allSettled(
        linked.map((f) => googleSheetsService.syncFacilityFromSheet(f.id, { throttleForSearch: true }))
      ),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
  } catch {
    // Non-blocking: search falls back to last synced DB state with stale indicator
  }
}

/**
 * Public Blood Availability Search:
 * Strips internal batch IDs, batch numbers, donor info, and individual unit expiry dates.
 * Returns facility-level summary with availability status badges.
 */
router.get('/blood', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = bloodMatchQuerySchema.parse(req.query);
    await refreshLinkedSheetsForSearch();
    const result = await matchingService.matchBloodInventory(query);

    const maskedMatches = result.matches.map((m) => {
      let availabilityStatus: 'AVAILABLE' | 'PARTIALLY_AVAILABLE' | 'NOT_AVAILABLE' = 'NOT_AVAILABLE';
      if (m.totalAvailableUnits >= result.requestedQuantity) {
        availabilityStatus = 'AVAILABLE';
      } else if (m.totalAvailableUnits > 0) {
        availabilityStatus = 'PARTIALLY_AVAILABLE';
      }

      const lastUpdatedIso = m.lastSuccessfulSyncAt
        ? new Date(m.lastSuccessfulSyncAt).toISOString()
        : new Date().toISOString();

      return {
        facilityId: m.facilityId,
        facilityName: m.facilityName,
        facilityType: m.facilityType,
        address: m.address,
        city: m.city,
        state: m.state,
        isVerified: m.isVerified,
        distanceKm: m.distanceKm,
        cityMatch: m.cityMatch,
        stateMatch: m.stateMatch,
        exactMatchUnits: m.exactMatchUnits,
        compatibleMatchUnits: m.compatibleMatchUnits,
        totalAvailableUnits: m.totalAvailableUnits,
        canFulfilComplete: m.canFulfilComplete,
        availabilityStatus,
        syncStatus: m.syncStatus,
        isStale: m.isStale,
        staleWarning: m.isStale
          ? 'Inventory sync is currently delayed or failing; verify with hospital before proceeding.'
          : null,
        lastUpdated: lastUpdatedIso,
      };
    });

    res.status(200).json({
      status: 'success',
      data: {
        recipientBloodGroup: result.recipientBloodGroup,
        componentCode: result.componentCode,
        compatibilityCategory: result.compatibilityCategory,
        compatibleDonorGroups: result.compatibleDonorGroups,
        requestedQuantity: result.requestedQuantity,
        matches: maskedMatches,
        lastUpdated: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Public Medicine Availability Search:
 * Strips internal batch IDs, batch numbers, and unit expiry details.
 * Returns facility-level summary with availability status badges.
 */
router.get('/medicine', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = medicineMatchQuerySchema.parse(req.query);
    await refreshLinkedSheetsForSearch();
    const result = await matchingService.matchMedicineInventory(query);

    const maskedMatches = result.matches.map((m) => {
      let availabilityStatus: 'AVAILABLE' | 'PARTIALLY_AVAILABLE' | 'NOT_AVAILABLE' = 'NOT_AVAILABLE';
      if (m.totalAvailableUnits >= result.requestedQuantity) {
        availabilityStatus = 'AVAILABLE';
      } else if (m.totalAvailableUnits > 0) {
        availabilityStatus = 'PARTIALLY_AVAILABLE';
      }

      const lastUpdatedIso = m.lastSuccessfulSyncAt
        ? new Date(m.lastSuccessfulSyncAt).toISOString()
        : new Date().toISOString();

      return {
        facilityId: m.facilityId,
        facilityName: m.facilityName,
        facilityType: m.facilityType,
        address: m.address,
        city: m.city,
        state: m.state,
        isVerified: m.isVerified,
        distanceKm: m.distanceKm,
        cityMatch: m.cityMatch,
        stateMatch: m.stateMatch,
        totalAvailableUnits: m.totalAvailableUnits,
        canFulfilComplete: m.canFulfilComplete,
        availabilityStatus,
        syncStatus: m.syncStatus,
        isStale: m.isStale,
        staleWarning: m.isStale
          ? 'Inventory sync is currently delayed or failing; verify with hospital before proceeding.'
          : null,
        lastUpdated: lastUpdatedIso,
      };
    });

    res.status(200).json({
      status: 'success',
      data: {
        medicineId: result.medicineId,
        requestedQuantity: result.requestedQuantity,
        allowPartial: result.allowPartial,
        matches: maskedMatches,
        lastUpdated: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
