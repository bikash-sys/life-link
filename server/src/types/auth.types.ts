export type UserRole = 'USER' | 'HOSPITAL' | 'ADMIN' | 'FACILITY_STAFF';

export type HospitalApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  phone?: string;
  role: UserRole;
  facilityId?: string | null;
  hospitalName?: string | null;
  contactPerson?: string | null;
  address?: string | null;
  approvalStatus?: HospitalApprovalStatus | null;
  rejectionReason?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
