export type UserRole = 'USER' | 'HOSPITAL' | 'ADMIN' | 'FACILITY_STAFF';

export type HospitalApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  facilityId?: string | null;
  hospitalName?: string | null;
  contactPerson?: string | null;
  address?: string | null;
  approvalStatus?: HospitalApprovalStatus | null;
  rejectionReason?: string | null;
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

export interface AdminStats {
  totalUsers: number;
  totalHospitals: number;
  pendingHospitals: number;
  approvedHospitals: number;
  rejectedHospitals: number;
}

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type RequestType = 'BLOOD' | 'MEDICINE';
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
  postalCode?: string | null;
  contactPhone: string;
  contactEmail?: string | null;
  isVerified: boolean;
  managerUserId?: string | null;
  createdAt?: string;
}

export interface BloodComponent {
  id: string;
  code: string;
  name: string;
  defaultShelfLifeDays: number;
  storageTempCelsius: string;
  description?: string | null;
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  dosageForm: string;
  strength: string;
  manufacturer?: string | null;
  category?: string | null;
  description?: string | null;
}

export interface BloodInventoryBatch {
  id: string;
  facilityId: string;
  facilityName?: string;
  facilityCity?: string;
  componentId: string;
  bloodGroup: BloodGroup;
  batchNumber: string;
  totalUnits: number;
  reservedUnits: number;
  availableUnits: number;
  collectionDate?: string;
  expiryDate: string;
  storageLocation?: string | null;
  status: string;
  component?: BloodComponent;
}

export interface MedicineInventoryBatch {
  id: string;
  facilityId: string;
  facilityName?: string;
  facilityCity?: string;
  medicineId: string;
  batchNumber: string;
  totalUnits: number;
  reservedUnits: number;
  availableUnits: number;
  expiryDate: string;
  storageLocation?: string | null;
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
  urgency: UrgencyLevel;
  status: RequestStatus;
  clinicalNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  items: RequestItem[];
  statusHistory?: RequestStatusHistory[];
  transactions?: RequestTransaction[];
}

export interface ActivityFeedItem {
  id: string;
  category: 'BLOOD' | 'MEDICINE' | 'REQUEST' | 'FACILITY';
  type: 'blood' | 'medicine' | 'donation' | 'alert' | 'transfer';
  action: string;
  title: string;
  detail: string;
  timestamp: string;
  actorName: string;
  createdAt: string;
}

export interface DashboardSummary {
  metrics: {
    totalBloodUnits: number;
    totalBloodBatches: number;
    criticalBloodGroupsCount: number;
    expiringBloodBatchesCount: number;
    totalMedicineUnits: number;
    totalMedicineBatches: number;
    lowStockMedicinesCount: number;
    activeRequestsCount: number;
    totalFacilitiesCount: number;
    verifiedFacilitiesCount: number;
  };
  bloodGroups: Array<{
    bloodGroup: BloodGroup;
    units: number;
    status: 'Healthy' | 'Low' | 'Critical';
    minThreshold: number;
  }>;
  medicineOverview: Array<{
    id: string;
    name: string;
    category: string;
    dosageForm: string;
    availableQuantity: number;
    unit: string;
    expiry: string;
    status: 'Available' | 'Low' | 'Critical' | 'Out of Stock';
    facility: string;
  }>;
}

