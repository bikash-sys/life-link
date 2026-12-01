export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export type InventoryHealthStatus = 'Healthy' | 'Low' | 'Critical';

export type MedicineStatus = 'Available' | 'Low' | 'Critical' | 'Out of Stock';

export type BatchStatus = 'AVAILABLE' | 'RESERVED' | 'EXPIRED' | 'QUARANTINED';

export interface BloodComponent {
  id: string;
  code: string;
  name: string;
  defaultShelfLifeDays: number;
  storageTempCelsius: string;
  description?: string | null;
}

export interface BloodBatchItem {
  id: string;
  batchNumber: string;
  facilityId: string;
  facilityName: string;
  componentId: string;
  componentCode: string;
  componentName: string;
  bloodGroup: BloodGroup;
  totalUnits: number;
  reservedUnits: number;
  availableUnits: number;
  collectionDate: string; // ISO date string YYYY-MM-DD
  expiryDate: string;     // ISO date string YYYY-MM-DD
  storageLocation: string;
  status: BatchStatus;
  healthStatus: InventoryHealthStatus;
  notes?: string;
}

export interface BloodGroupSummary {
  bloodGroup: BloodGroup;
  units: number;
  status: InventoryHealthStatus;
  trend?: string;
  minThreshold: number;
}

export interface MedicineItem {
  id: string;
  name: string;
  category: string;
  dosageForm: string;
  availableQuantity: number;
  unit: string;
  expiry: string; // e.g. "Dec 2027"
  status: MedicineStatus;
  facility: string;
}

export interface RecentActivityItem {
  id: string;
  title: string;
  timestamp: string;
  type: 'blood' | 'medicine' | 'donation' | 'alert' | 'transfer';
  detail?: string;
}

export interface DashboardStat {
  id: string;
  label: string;
  value: string;
  subtext: string;
  badgeText: string;
  badgeType: 'neutral' | 'warning' | 'critical' | 'success';
}

export type UserRole = 'USER' | 'HOSPITAL' | 'ADMIN' | 'FACILITY_STAFF';

export type HospitalApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface UserProfile {
  id: string;
  name: string;
  fullName?: string;
  phone?: string;
  email: string;
  role: 'USER' | 'HOSPITAL' | 'ADMIN' | 'FACILITY_STAFF' | 'FACILITY_ADMIN' | 'PHARMACIST' | 'VOLUNTEER';
  status?: 'ACTIVE' | 'SUSPENDED';
  facilityId?: string | null;
  facilityName?: string;
  facilityCity?: string;
  hospitalName?: string | null;
  contactPerson?: string | null;
  address?: string | null;
  approvalStatus?: HospitalApprovalStatus | null;
  rejectionReason?: string | null;
  createdAt?: string;
}

export interface HospitalApplication {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  facilityId?: string | null;
  hospitalName?: string | null;
  contactPerson?: string | null;
  address?: string | null;
  approvalStatus: HospitalApprovalStatus;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt?: string;
}
