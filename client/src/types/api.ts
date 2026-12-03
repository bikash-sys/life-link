export type UserRole = 'USER' | 'HOSPITAL' | 'ADMIN' | 'FACILITY_STAFF';

export type HospitalApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  status?: 'ACTIVE' | 'SUSPENDED';
  facilityId?: string | null;
  hospitalName?: string | null;
  contactPerson?: string | null;
  address?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  sheetUrl?: string | null;
  sheetId?: string | null;
  sheetMapping?: SheetColumnMapping | null;
  approvalStatus?: HospitalApprovalStatus | null;
  rejectionReason?: string | null;
  createdAt?: string;
}

export const OFFICIAL_TEMPLATE_URL =
  'https://docs.google.com/spreadsheets/d/1UzWpYBSBxNCD16chVBtzS-MJ5KFtQ8XJ7-MRrAu0PiE/edit?usp=sharing';

export interface SheetColumnMapping {
  sheetName?: string;
  columns?: Record<string, string>;
}

export interface SheetPreviewResult {
  sheetId: string;
  normalizedUrl: string;
  headers: string[];
  bloodRows: Array<{
    rowNumber: number;
    bloodGroup: string;
    componentCode: string;
    unitsAvailable: number;
    unit: string;
    expiryDate: string;
    batchNumber: string;
    isExpired: boolean;
    statusMismatchWarning?: string;
  }>;
  medicineRows: Array<{
    rowNumber: number;
    medicineName: string;
    genericName: string;
    strength: string;
    dosageForm: string;
    quantity: number;
    unit: string;
    expiryDate: string;
    batchNumber: string;
    isExpired: boolean;
    statusMismatchWarning?: string;
  }>;
  invalidRows: Array<{ sheet: 'UNIFIED'; rowNumber: number; reason: string }>;
  warnings: string[];
  summary: {
    validBloodRows: number;
    totalBloodUnits: number;
    validMedicineRows: number;
    totalMedicineUnits: number;
    expiredRows: number;
    invalidRowCount: number;
  };
}

export interface MyFacilitySheetInfo {
  facilityId: string | null;
  name?: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  sheetUrl?: string | null;
  sheetId?: string | null;
  sheetMapping?: SheetColumnMapping | null;
  syncStatus?: string;
  lastSyncAt?: string | null;
  lastSuccessfulSyncAt?: string | null;
  lastSyncError?: string | null;
  isStale?: boolean;
}

export interface HospitalApplication {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  status?: 'ACTIVE' | 'SUSPENDED';
  facilityId?: string | null;
  hospitalName?: string | null;
  contactPerson?: string | null;
  address?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  sheetUrl?: string | null;
  approvalStatus: HospitalApprovalStatus;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminStats {
  totalUsers: number;
  totalHospitals: number;
  pendingHospitals: number;
  approvedHospitals: number;
  rejectedHospitals: number;
  totalRequests?: number;
  pendingRequests?: number;
  urgentRequests?: number;
  completedRequests?: number;
  bloodRequests?: number;
  medicineRequests?: number;
}

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type RequestType = 'BLOOD' | 'MEDICINE';
export type RequestScope = 'LOCAL' | 'NATIONWIDE';
export type UrgencyLevel = 'NORMAL' | 'URGENT' | 'CRITICAL';
export type RequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'RESERVED'
  | 'PARTIALLY_FULFILLED'
  | 'FULFILLED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface Facility {
  id: string;
  name: string;
  facilityType: 'HOSPITAL' | 'BLOOD_BANK' | 'PHARMACY';
  address: string;
  city: string;
  state: string;
  contactPhone: string;
  isVerified: boolean;
}

export interface BloodComponent {
  id: string;
  code: string;
  name: string;
  defaultShelfLifeDays: number;
  storageTempCelsius: string;
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  dosageForm: string;
  strength: string;
}

export interface BloodInventoryBatch {
  id: string;
  facilityId: string;
  componentId: string;
  bloodGroup: BloodGroup;
  batchNumber: string;
  totalUnits: number;
  reservedUnits: number;
  availableUnits: number;
  expiryDate: string;
  status: string;
  component?: BloodComponent;
}

export interface MedicineInventoryBatch {
  id: string;
  facilityId: string;
  medicineId: string;
  batchNumber: string;
  totalUnits: number;
  reservedUnits: number;
  availableUnits: number;
  expiryDate: string;
  status: string;
  medicine?: Medicine;
}

export interface BloodFacilityMatch {
  facilityId: string;
  facilityName: string;
  facilityType: string;
  city: string;
  state: string;
  isVerified: boolean;
  distanceKm: number | null;
  cityMatch: boolean;
  exactMatchUnits: number;
  compatibleMatchUnits: number;
  totalAvailableUnits: number;
  canFulfilComplete: boolean;
  batches: Array<{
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
  }>;
}

export interface MedicineFacilityMatch {
  facilityId: string;
  facilityName: string;
  facilityType: string;
  city: string;
  state: string;
  isVerified: boolean;
  distanceKm: number | null;
  cityMatch: boolean;
  totalAvailableUnits: number;
  canFulfilComplete: boolean;
  batches: Array<{
    batchId: string;
    batchNumber: string;
    medicineId: string;
    medicineName: string;
    genericName: string;
    strength: string;
    availableUnits: number;
    expiryDate: string;
  }>;
}

export interface RequestItem {
  id: string;
  requestId: string;
  bloodComponentId?: string | null;
  bloodComponentCode?: string | null;
  bloodComponentName?: string | null;
  bloodGroup?: BloodGroup | null;
  medicineId?: string | null;
  medicineName?: string | null;
  medicineGenericName?: string | null;
  medicineStrength?: string | null;
  quantityRequested: number;
  quantityReserved: number;
  quantityFulfilled: number;
}

export interface RequestStatusHistory {
  id: string;
  requestId: string;
  fromStatus?: string | null;
  toStatus: string;
  changedByUserId?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface RequestTransaction {
  id: string;
  requestId: string;
  requestItemId: string;
  facilityId: string;
  inventoryType: 'BLOOD' | 'MEDICINE';
  batchId: string;
  batchNumber?: string | null;
  quantityFulfilled: number;
  status: string;
  notes?: string | null;
  createdAt: string;
}

export interface HospitalRequestEligibility {
  acceptedByThisHospital: boolean;
  acceptedByOtherHospital: boolean;
  canApprove: boolean;
  availableUnitsAtHospital: number;
  ineligibleReason: string | null;
}

export interface RequestRecord {
  id: string;
  requestNumber: string;
  requesterId: string;
  requesterName?: string;
  requesterEmail?: string;
  facilityId: string;
  facilityName?: string;
  facilityCity?: string;
  requestType: RequestType;
  requestScope?: RequestScope;
  requesterCity?: string | null;
  urgency: UrgencyLevel;
  status: RequestStatus;
  clinicalNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  items: RequestItem[];
  statusHistory?: RequestStatusHistory[];
  transactions?: RequestTransaction[];
  hospitalEligibility?: HospitalRequestEligibility;
}

