import { Router, Request, Response, NextFunction } from 'express';
import { MatchingService } from '../services/matching.service.js';
import { bloodMatchQuerySchema, medicineMatchQuerySchema } from '../validators/request.validator.js';

const router = Router();
const matchingService = new MatchingService();

/**
 * Public Blood Availability Search:
 * Strips internal batch IDs, batch numbers, donor info, and individual unit expiry dates.
 * Returns facility-level summary with availability status badges.
 */
router.get('/blood', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = bloodMatchQuerySchema.parse(req.query);
    const result = await matchingService.matchBloodInventory(query);

    const maskedMatches = result.matches.map((m) => {
      let availabilityStatus: 'AVAILABLE' | 'PARTIALLY_AVAILABLE' | 'NOT_AVAILABLE' = 'NOT_AVAILABLE';
      if (m.totalAvailableUnits >= result.requestedQuantity) {
        availabilityStatus = 'AVAILABLE';
      } else if (m.totalAvailableUnits > 0) {
        availabilityStatus = 'PARTIALLY_AVAILABLE';
      }

      return {
        facilityId: m.facilityId,
        facilityName: m.facilityName,
        facilityType: m.facilityType,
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
        lastUpdated: new Date().toISOString(),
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
    const result = await matchingService.matchMedicineInventory(query);

    const maskedMatches = result.matches.map((m) => {
      let availabilityStatus: 'AVAILABLE' | 'PARTIALLY_AVAILABLE' | 'NOT_AVAILABLE' = 'NOT_AVAILABLE';
      if (m.totalAvailableUnits >= result.requestedQuantity) {
        availabilityStatus = 'AVAILABLE';
      } else if (m.totalAvailableUnits > 0) {
        availabilityStatus = 'PARTIALLY_AVAILABLE';
      }

      return {
        facilityId: m.facilityId,
        facilityName: m.facilityName,
        facilityType: m.facilityType,
        city: m.city,
        state: m.state,
        isVerified: m.isVerified,
        distanceKm: m.distanceKm,
        cityMatch: m.cityMatch,
        stateMatch: m.stateMatch,
        totalAvailableUnits: m.totalAvailableUnits,
        canFulfilComplete: m.canFulfilComplete,
        availabilityStatus,
        lastUpdated: new Date().toISOString(),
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
