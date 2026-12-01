import { BloodGroup, InventoryHealthStatus } from '../types';

/**
 * Clinical safe reserve thresholds per ABO/Rh blood group.
 * Used to flag "Low" and "Critical" inventory levels consistently.
 */
export const BLOOD_GROUP_THRESHOLDS: Record<BloodGroup, number> = {
  'A+': 40,
  'A-': 25,
  'B+': 40,
  'B-': 25,
  'AB+': 20,
  'AB-': 15,
  'O+': 50,
  'O-': 35,
};

export function deriveBloodHealthStatus(
  units: number,
  bloodGroup: BloodGroup
): InventoryHealthStatus {
  const threshold = BLOOD_GROUP_THRESHOLDS[bloodGroup] || 30;
  if (units < threshold * 0.5) {
    return 'Critical';
  }
  if (units < threshold) {
    return 'Low';
  }
  return 'Healthy';
}

export function canManageInventoryRole(role?: string | null, approvalStatus?: string | null): boolean {
  if (role === 'ADMIN' || role === 'FACILITY_STAFF' || role === 'FACILITY_ADMIN') {
    return true;
  }
  if (role === 'HOSPITAL') {
    return !approvalStatus || approvalStatus === 'APPROVED';
  }
  return false;
}
