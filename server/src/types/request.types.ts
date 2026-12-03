import { BloodGroup } from './inventory.types.js';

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

export interface RequestItemRecord {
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

export interface RequestStatusHistoryRecord {
  id: string;
  requestId: string;
  fromStatus?: string | null;
  toStatus: string;
  changedByUserId?: string | null;
  notes?: string | null;
  createdAt: Date;
}

export interface RequestTransactionRecord {
  id: string;
  requestId: string;
  requestItemId: string;
  facilityId: string;
  inventoryType: 'BLOOD' | 'MEDICINE';
  batchId: string;
  batchNumber?: string | null;
  quantityFulfilled: number;
  status: string;
  actorId?: string | null;
  idempotencyKey?: string | null;
  notes?: string | null;
  createdAt: Date;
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
  requestScope: RequestScope;
  requesterCity?: string | null;
  normalizedCity?: string | null;
  urgency: UrgencyLevel;
  status: RequestStatus;
  clinicalNotes?: string | null;
  expiresAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  items: RequestItemRecord[];
  statusHistory?: RequestStatusHistoryRecord[];
  transactions?: RequestTransactionRecord[];
  hospitalEligibility?: HospitalRequestEligibility;
}

export interface RequestFilterOptions {
  requesterId?: string;
  facilityId?: string;
  status?: RequestStatus;
  requestType?: RequestType;
  urgency?: UrgencyLevel;
  search?: string;
  scope?: 'mine' | 'facility' | 'all';
  sortBy?: 'createdAt' | 'urgency' | 'status';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

