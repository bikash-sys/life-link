import { UserRole, HospitalApprovalStatus } from './auth.types.js';

export { HospitalApprovalStatus };

export type AccountStatus = 'ACTIVE' | 'SUSPENDED';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  googleId?: string | null;
  authProvider?: 'LOCAL' | 'GOOGLE';
  fullName: string;
  phone: string;
  role: UserRole;
  status?: AccountStatus;
  facilityId?: string | null;
  hospitalName?: string | null;
  contactPerson?: string | null;
  address?: string | null;
  city?: string | null;
  approvalStatus?: HospitalApprovalStatus | null;
  rejectionReason?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  sheetUrl?: string | null;
  sheetId?: string | null;
  sheetMapping?: any;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Public/safe user representation omitting sensitive credentials (e.g. passwordHash).
 */
export type SafeUser = Omit<UserRecord, 'passwordHash'>;

export interface UserFilterOptions {
  role?: UserRole;
  status?: AccountStatus;
  approvalStatus?: HospitalApprovalStatus;
  search?: string;
  createdFrom?: string;
  createdTo?: string;
  limit?: number;
  offset?: number;
}

export interface UserStats {
  totalUsers: number;
  totalHospitals: number;
  pendingHospitals: number;
  approvedHospitals: number;
  rejectedHospitals: number;
  totalRequests: number;
  pendingRequests: number;
  urgentRequests: number;
  completedRequests: number;
  bloodRequests: number;
  medicineRequests: number;
}

/**
 * Contract for User Persistence operations.
 * Allows transparent swapping between InMemory and PostgreSQL/Prisma implementations.
 */
export interface IUserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findByGoogleId(googleId: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(userData: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserRecord>;
  update(id: string, updates: Partial<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>): Promise<UserRecord>;
  delete(id: string): Promise<boolean>;
  findUsers(filter?: UserFilterOptions): Promise<{ data: UserRecord[]; total: number }>;
  findHospitals(status?: HospitalApprovalStatus): Promise<UserRecord[]>;
  getStats(): Promise<UserStats>;
  clear(): Promise<void>;
}
