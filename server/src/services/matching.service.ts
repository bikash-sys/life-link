import { Facility } from '../types/facility.types.js';
import { BloodGroup } from '../types/inventory.types.js';
import { BloodMatchQuery, MedicineMatchQuery } from '../validators/request.validator.js';
import { BloodCompatibilityService, BloodComponentCategory } from './bloodCompatibility.service.js';
import { FacilityService } from './facility.service.js';
import { InventoryService } from './inventory.service.js';

export interface MatchedBloodBatch {
  batchId: string;
  batchNumber: string;
  bloodGroup: BloodGroup;
  componentId: string;
  componentCode: string;
  componentName: string;
  availableUnits: number;
  expiryDate: string;
  isExactMatch: boolean;
  matchType: 'EXACT' | 'COMPATIBLE';
}

export interface BloodFacilityMatch {
  facilityId: string;
  facilityName: string;
  facilityType: Facility['facilityType'];
  address: string;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  isVerified: boolean;
  syncStatus: Facility['syncStatus'];
  lastSuccessfulSyncAt: Date | null;
  isStale: boolean;
  distanceKm: number | null;
  cityMatch: boolean;
  stateMatch: boolean;
  exactMatchUnits: number;
  compatibleMatchUnits: number;
  totalAvailableUnits: number;
  canFulfilComplete: boolean;
  batches: MatchedBloodBatch[];
}

export interface BloodMatchResult {
  recipientBloodGroup: BloodGroup;
  componentCode: string;
  compatibilityCategory: BloodComponentCategory;
  compatibleDonorGroups: BloodGroup[];
  requestedQuantity: number;
  matches: BloodFacilityMatch[];
}

export interface MatchedMedicineBatch {
  batchId: string;
  batchNumber: string;
  medicineId: string;
  medicineName: string;
  genericName: string;
  strength: string;
  availableUnits: number;
  expiryDate: string;
}

export interface MedicineFacilityMatch {
  facilityId: string;
  facilityName: string;
  facilityType: Facility['facilityType'];
  address: string;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  isVerified: boolean;
  syncStatus: Facility['syncStatus'];
  lastSuccessfulSyncAt: Date | null;
  isStale: boolean;
  distanceKm: number | null;
  cityMatch: boolean;
  stateMatch: boolean;
  totalAvailableUnits: number;
  canFulfilComplete: boolean;
  batches: MatchedMedicineBatch[];
}

export interface MedicineMatchResult {
  medicineId: string;
  requestedQuantity: number;
  allowPartial: boolean;
  matches: MedicineFacilityMatch[];
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

function computeLocationMetrics(
  facility: Facility,
  query: { city?: string; state?: string; latitude?: number; longitude?: number }
): { distanceKm: number | null; cityMatch: boolean; stateMatch: boolean } {
  const hasQueryCoords =
    typeof query.latitude === 'number' && typeof query.longitude === 'number';
  const hasFacilityCoords =
    typeof facility.latitude === 'number' && typeof facility.longitude === 'number';

  const distanceKm =
    hasQueryCoords && hasFacilityCoords
      ? haversineKm(query.latitude!, query.longitude!, facility.latitude!, facility.longitude!)
      : null;

  const cityMatch = Boolean(
    query.city && facility.city.toLowerCase() === query.city.toLowerCase()
  );
  const stateMatch = Boolean(
    query.state && facility.state.toLowerCase() === query.state.toLowerCase()
  );

  return { distanceKm, cityMatch, stateMatch };
}

function compareFacilityLocation(
  a: { distanceKm: number | null; cityMatch: boolean; stateMatch: boolean },
  b: { distanceKm: number | null; cityMatch: boolean; stateMatch: boolean }
): number {
  if (a.distanceKm !== null && b.distanceKm !== null) {
    return a.distanceKm - b.distanceKm;
  }
  if (a.distanceKm !== null) return -1;
  if (b.distanceKm !== null) return 1;
  if (a.cityMatch !== b.cityMatch) return a.cityMatch ? -1 : 1;
  if (a.stateMatch !== b.stateMatch) return a.stateMatch ? -1 : 1;
  return 0;
}

export class MatchingService {
  private inventoryService = new InventoryService();
  private facilityService = new FacilityService();

  public async matchBloodInventory(query: BloodMatchQuery): Promise<BloodMatchResult> {
    const components = await this.inventoryService.listBloodComponents();
    const matchedComponent = query.componentId
      ? components.find((c) => c.id === query.componentId)
      : query.componentCode
      ? components.find((c) => c.code.toUpperCase() === query.componentCode!.toUpperCase())
      : undefined;

    const componentCode = matchedComponent?.code || query.componentCode || 'PRBC';
    const compatibilityCategory = BloodCompatibilityService.getCategoryForComponentCode(componentCode);
    const compatibleDonorGroups = BloodCompatibilityService.getCompatibleDonorGroups(
      query.bloodGroup,
      componentCode
    );

    const [{ data: batches }, { data: facilities }] = await Promise.all([
      this.inventoryService.listBloodInventory({
        componentId: matchedComponent?.id,
        componentCode: !matchedComponent?.id ? query.componentCode : undefined,
        availableOnly: true,
        excludeExpired: true,
        limit: 100,
      }),
      this.facilityService.listFacilities({
        isVerified: query.verifiedOnly ? true : undefined,
        limit: 100,
      }),
    ]);

    const facilityMap = new Map<string, Facility>(facilities.map((f) => [f.id, f]));
    const grouped = new Map<string, BloodFacilityMatch>();

    for (const batch of batches) {
      if (batch.status !== 'AVAILABLE' || batch.availableUnits <= 0) continue;

      const facility = facilityMap.get(batch.facilityId);
      if (!facility) continue;
      if (query.verifiedOnly && !facility.isVerified) continue;

      const compat = BloodCompatibilityService.isCompatible(
        query.bloodGroup,
        batch.bloodGroup,
        componentCode
      );
      if (!compat.compatible) continue;

      let entry = grouped.get(facility.id);
      if (!entry) {
        const loc = computeLocationMetrics(facility, query);
        entry = {
          facilityId: facility.id,
          facilityName: facility.name,
          facilityType: facility.facilityType,
          address: facility.address,
          city: facility.city,
          state: facility.state,
          latitude: facility.latitude ?? null,
          longitude: facility.longitude ?? null,
          isVerified: facility.isVerified,
          syncStatus: facility.syncStatus ?? 'NEVER_SYNCED',
          lastSuccessfulSyncAt: facility.lastSuccessfulSyncAt ?? null,
          isStale: Boolean(facility.isStale),
          distanceKm: loc.distanceKm,
          cityMatch: loc.cityMatch,
          stateMatch: loc.stateMatch,
          exactMatchUnits: 0,
          compatibleMatchUnits: 0,
          totalAvailableUnits: 0,
          canFulfilComplete: false,
          batches: [],
        };
        grouped.set(facility.id, entry);
      }

      if (compat.isExactMatch) {
        entry.exactMatchUnits += batch.availableUnits;
      } else {
        entry.compatibleMatchUnits += batch.availableUnits;
      }
      entry.totalAvailableUnits += batch.availableUnits;
      entry.canFulfilComplete = entry.totalAvailableUnits >= query.quantity;

      entry.batches.push({
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        bloodGroup: batch.bloodGroup,
        componentId: batch.componentId,
        componentCode: batch.component?.code || componentCode,
        componentName: batch.component?.name || componentCode,
        availableUnits: batch.availableUnits,
        expiryDate: batch.expiryDate,
        isExactMatch: compat.isExactMatch,
        matchType: compat.isExactMatch ? 'EXACT' : 'COMPATIBLE',
      });
    }

    const matches = Array.from(grouped.values()).map((facMatch) => {
      facMatch.batches.sort((a, b) => {
        if (a.isExactMatch !== b.isExactMatch) return a.isExactMatch ? -1 : 1;
        return a.expiryDate.localeCompare(b.expiryDate);
      });
      return facMatch;
    });

    const hasUserCoords =
      typeof query.latitude === 'number' && typeof query.longitude === 'number';

    matches.sort((a, b) => {
      if (hasUserCoords) {
        // Nearest-first sorting when user coordinates are provided, keeping available stock first
        const aHasStock = a.totalAvailableUnits > 0;
        const bHasStock = b.totalAvailableUnits > 0;
        if (aHasStock !== bHasStock) return aHasStock ? -1 : 1;
        const locCmp = compareFacilityLocation(a, b);
        if (locCmp !== 0) return locCmp;
      }
      // Fallback / tie-breaker: exact-match stock, complete fulfilment, location, total units
      const aHasExact = a.exactMatchUnits > 0;
      const bHasExact = b.exactMatchUnits > 0;
      if (aHasExact !== bHasExact) return aHasExact ? -1 : 1;
      if (a.canFulfilComplete !== b.canFulfilComplete) return a.canFulfilComplete ? -1 : 1;
      const locCmp = compareFacilityLocation(a, b);
      if (locCmp !== 0) return locCmp;
      return b.totalAvailableUnits - a.totalAvailableUnits;
    });

    return {
      recipientBloodGroup: query.bloodGroup,
      componentCode,
      compatibilityCategory,
      compatibleDonorGroups,
      requestedQuantity: query.quantity,
      matches,
    };
  }

  public async matchMedicineInventory(query: MedicineMatchQuery): Promise<MedicineMatchResult> {
    const [{ data: batches }, { data: facilities }] = await Promise.all([
      this.inventoryService.listMedicineInventory({
        medicineId: query.medicineId,
        availableOnly: true,
        excludeExpired: true,
        limit: 100,
      }),
      this.facilityService.listFacilities({
        isVerified: query.verifiedOnly ? true : undefined,
        limit: 100,
      }),
    ]);

    const facilityMap = new Map<string, Facility>(facilities.map((f) => [f.id, f]));
    const grouped = new Map<string, MedicineFacilityMatch>();

    for (const batch of batches) {
      if (batch.status !== 'AVAILABLE' || batch.availableUnits <= 0) continue;

      const facility = facilityMap.get(batch.facilityId);
      if (!facility) continue;
      if (query.verifiedOnly && !facility.isVerified) continue;

      let entry = grouped.get(facility.id);
      if (!entry) {
        const loc = computeLocationMetrics(facility, query);
        entry = {
          facilityId: facility.id,
          facilityName: facility.name,
          facilityType: facility.facilityType,
          address: facility.address,
          city: facility.city,
          state: facility.state,
          latitude: facility.latitude ?? null,
          longitude: facility.longitude ?? null,
          isVerified: facility.isVerified,
          syncStatus: facility.syncStatus ?? 'NEVER_SYNCED',
          lastSuccessfulSyncAt: facility.lastSuccessfulSyncAt ?? null,
          isStale: Boolean(facility.isStale),
          distanceKm: loc.distanceKm,
          cityMatch: loc.cityMatch,
          stateMatch: loc.stateMatch,
          totalAvailableUnits: 0,
          canFulfilComplete: false,
          batches: [],
        };
        grouped.set(facility.id, entry);
      }

      entry.totalAvailableUnits += batch.availableUnits;
      entry.canFulfilComplete = entry.totalAvailableUnits >= query.quantity;
      entry.batches.push({
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        medicineId: batch.medicineId,
        medicineName: batch.medicine?.name || 'Medicine',
        genericName: batch.medicine?.genericName || '',
        strength: batch.medicine?.strength || '',
        availableUnits: batch.availableUnits,
        expiryDate: batch.expiryDate,
      });
    }

    let matches = Array.from(grouped.values()).filter(
      (m) => query.allowPartial || m.canFulfilComplete
    );

    matches = matches.map((facMatch) => {
      facMatch.batches.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
      return facMatch;
    });

    const hasUserCoords =
      typeof query.latitude === 'number' && typeof query.longitude === 'number';

    matches.sort((a, b) => {
      if (hasUserCoords) {
        const aHasStock = a.totalAvailableUnits > 0;
        const bHasStock = b.totalAvailableUnits > 0;
        if (aHasStock !== bHasStock) return aHasStock ? -1 : 1;
        const locCmp = compareFacilityLocation(a, b);
        if (locCmp !== 0) return locCmp;
      }
      if (a.canFulfilComplete !== b.canFulfilComplete) return a.canFulfilComplete ? -1 : 1;
      const locCmp = compareFacilityLocation(a, b);
      if (locCmp !== 0) return locCmp;
      return b.totalAvailableUnits - a.totalAvailableUnits;
    });

    return {
      medicineId: query.medicineId,
      requestedQuantity: query.quantity,
      allowPartial: query.allowPartial,
      matches,
    };
  }
}

