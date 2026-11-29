export type UserRole = 'USER' | 'HOSPITAL' | 'ADMIN' | 'FACILITY_STAFF';

export type HospitalApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  facilityId?: string | null;
  hospitalName?: string | null;
  approvalStatus?: HospitalApprovalStatus | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
