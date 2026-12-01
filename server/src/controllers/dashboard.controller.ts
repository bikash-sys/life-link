import { Request, Response, NextFunction } from 'express';
import { getPrismaClient } from '../db/prisma.js';
import { inventoryService } from '../services/inventory.service.js';
import { facilityService } from '../services/facility.service.js';
import { RequestService } from '../services/request.service.js';

const ALL_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const BLOOD_GROUP_THRESHOLDS: Record<string, number> = {
  'A+': 40,
  'A-': 25,
  'B+': 40,
  'B-': 25,
  'AB+': 20,
  'AB-': 15,
  'O+': 50,
  'O-': 35,
};

/**
 * Aggregates real summary metrics from actual inventory, facilities, and requests.
 * Avoids exposing any sensitive patient data while giving the Dashboard real numbers.
 */
export const getDashboardSummaryHandler = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const isPostgres = process.env.STORAGE_DRIVER === 'postgres';

    const [bloodResult, medResult, facilitiesResult] = await Promise.all([
      inventoryService.listBloodInventory({ limit: 100, page: 1 }),
      inventoryService.listMedicineInventory({ limit: 100, page: 1 }),
      facilityService.listFacilities({ limit: 100, page: 1 }),
    ]);

    let activeRequestsCount = 0;
    if (isPostgres) {
      const prisma = getPrismaClient();
      activeRequestsCount = await prisma.request.count({
        where: {
          status: {
            in: ['PENDING', 'APPROVED', 'RESERVED', 'PARTIALLY_FULFILLED'],
          },
        },
      });
    } else {
      activeRequestsCount = RequestService.getActiveRequestsCountInMemory();
    }

    // Aggregate real available blood units by blood group
    const groupUnitTotals: Record<string, number> = {};
    for (const grp of ALL_BLOOD_GROUPS) {
      groupUnitTotals[grp] = 0;
    }

    let totalBloodUnits = 0;
    let expiringBloodBatchesCount = 0;
    const now = new Date();
    const sevenDaysLater = new Date(now);
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);

    for (const batch of bloodResult.data) {
      totalBloodUnits += batch.availableUnits;
      groupUnitTotals[batch.bloodGroup] =
        (groupUnitTotals[batch.bloodGroup] || 0) + batch.availableUnits;

      const expDate = new Date(batch.expiryDate);
      if (batch.status === 'AVAILABLE' && expDate >= now && expDate <= sevenDaysLater) {
        expiringBloodBatchesCount++;
      }
    }

    const bloodGroups = ALL_BLOOD_GROUPS.map((bloodGroup) => {
      const units = groupUnitTotals[bloodGroup] || 0;
      const minThreshold = BLOOD_GROUP_THRESHOLDS[bloodGroup] || 30;
      let status: 'Healthy' | 'Low' | 'Critical' = 'Healthy';
      if (units < minThreshold * 0.5) {
        status = 'Critical';
      } else if (units < minThreshold) {
        status = 'Low';
      }
      return {
        bloodGroup,
        units,
        status,
        minThreshold,
      };
    });

    const criticalBloodGroupsCount = bloodGroups.filter((g) => g.status === 'Critical').length;

    // Aggregate medicine inventory
    let totalMedicineUnits = 0;
    let lowStockMedicinesCount = 0;
    for (const medBatch of medResult.data) {
      totalMedicineUnits += medBatch.availableUnits;
      if (medBatch.availableUnits > 0 && medBatch.availableUnits < 25) {
        lowStockMedicinesCount++;
      }
    }

    const medicineOverview = medResult.data.slice(0, 6).map((batch) => {
      let status: 'Available' | 'Low' | 'Critical' | 'Out of Stock' = 'Available';
      if (batch.status === 'EXPIRED' || batch.availableUnits === 0) {
        status = 'Out of Stock';
      } else if (batch.availableUnits < 15) {
        status = 'Critical';
      } else if (batch.availableUnits < 40) {
        status = 'Low';
      }

      return {
        id: batch.id,
        name: batch.medicine?.name || 'Essential Medicine',
        category: batch.medicine?.category || 'Pharmaceutical',
        dosageForm: batch.medicine?.dosageForm || 'UNIT',
        availableQuantity: batch.availableUnits,
        unit: 'units',
        expiry: batch.expiryDate,
        status,
        facility: batch.facilityName || 'Registered Facility',
      };
    });

    const verifiedFacilitiesCount = facilitiesResult.data.filter((f) => f.isVerified).length;

    res.status(200).json({
      status: 'success',
      data: {
        metrics: {
          totalBloodUnits,
          totalBloodBatches: bloodResult.pagination.total,
          criticalBloodGroupsCount,
          expiringBloodBatchesCount,
          totalMedicineUnits,
          totalMedicineBatches: medResult.pagination.total,
          lowStockMedicinesCount,
          activeRequestsCount,
          totalFacilitiesCount: facilitiesResult.pagination.total,
          verifiedFacilitiesCount,
        },
        bloodGroups,
        medicineOverview,
      },
    });
  } catch (error) {
    next(error);
  }
};
