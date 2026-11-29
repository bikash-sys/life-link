import { UserRole, HospitalApprovalStatus } from './auth.types.js';

export { HospitalApprovalStatus };

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string;
  role: UserRole;
  facilityId?: string | null;
  hospitalName?: string | null;
  contactPerson?: string | null;
  address?: string | null;
  approvalStatus?: HospitalApprovalStatus | null;
  rejectionReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Public/safe user representation omitting sensitive credentials (e.g. passwordHash).
 */
export type SafeUser = Omit<UserRecord, 'passwordHash'>;

export interface UserStats {
  totalUsers: number;
  totalHospitals: number;
  pendingHospitals: number;
  approvedHospitals: number;
  rejectedHospitals: number;
}

/**
 * Contract for User Persistence operations.
 * Allows transparent swapping between InMemory and PostgreSQL/Prisma implementations.
 */
export interface IUserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(userData: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserRecord>;
  update(id: string, updates: Partial<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>): Promise<UserRecord>;
  findHospitals(status?: HospitalApprovalStatus): Promise<UserRecord[]>;
  getStats(): Promise<UserStats>;
  clear(): Promise<void>;
}
