import { BloodGroup } from '../types/inventory.types.js';

export type BloodComponentCategory = 'RBC' | 'PLASMA' | 'PLATELETS';

/**
 * Red Blood Cell / Whole Blood compatibility:
 * Maps recipient blood group -> compatible donor blood groups (ordered from exact match to universal donor).
 */
const RBC_COMPATIBILITY: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'],
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-'],
};

/**
 * Plasma compatibility (FFP / Cryoprecipitate):
 * Inverse of RBC ABO rules (AB is universal plasma donor, O is universal plasma recipient).
 * Exact blood group is listed first for prioritization.
 */
const PLASMA_COMPATIBILITY: Record<BloodGroup, BloodGroup[]> = {
  'AB+': ['AB+', 'AB-'],
  'AB-': ['AB-', 'AB+'],
  'A+': ['A+', 'A-', 'AB+', 'AB-'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'B+': ['B+', 'B-', 'AB+', 'AB-'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

/**
 * Platelet compatibility:
 * ABO-identical is preferred; plasma-compatible (AB) is accepted as fallback.
 */
const PLATELET_COMPATIBILITY: Record<BloodGroup, BloodGroup[]> = {
  'AB+': ['AB+', 'AB-'],
  'AB-': ['AB-', 'AB+'],
  'A+': ['A+', 'A-', 'AB+', 'AB-'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'B+': ['B+', 'B-', 'AB+', 'AB-'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export class BloodCompatibilityService {
  /**
   * Resolves a blood component code into its clinical compatibility category.
   */
  public static getCategoryForComponentCode(componentCode?: string | null): BloodComponentCategory {
    const code = (componentCode || 'PRBC').toUpperCase().trim();
    if (code === 'FFP' || code === 'CRYOPRECIPITATE' || code === 'CRYO' || code === 'PLASMA') {
      return 'PLASMA';
    }
    if (code === 'PLATELETS' || code === 'PLT') {
      return 'PLATELETS';
    }
    return 'RBC';
  }

  /**
   * Returns ordered compatible donor blood groups for a recipient blood group and component code.
   */
  public static getCompatibleDonorGroups(
    recipientGroup: BloodGroup,
    componentCode?: string | null
  ): BloodGroup[] {
    const category = BloodCompatibilityService.getCategoryForComponentCode(componentCode);
    switch (category) {
      case 'PLASMA':
        return [...PLASMA_COMPATIBILITY[recipientGroup]];
      case 'PLATELETS':
        return [...PLATELET_COMPATIBILITY[recipientGroup]];
      case 'RBC':
      default:
        return [...RBC_COMPATIBILITY[recipientGroup]];
    }
  }

  /**
   * Checks if a donor blood group is compatible with a recipient blood group for a component.
   */
  public static isCompatible(
    recipientGroup: BloodGroup,
    donorGroup: BloodGroup,
    componentCode?: string | null
  ): { compatible: boolean; isExactMatch: boolean; category: BloodComponentCategory } {
    const category = BloodCompatibilityService.getCategoryForComponentCode(componentCode);
    const compatibleGroups = BloodCompatibilityService.getCompatibleDonorGroups(
      recipientGroup,
      componentCode
    );
    return {
      compatible: compatibleGroups.includes(donorGroup),
      isExactMatch: donorGroup === recipientGroup,
      category,
    };
  }
}

