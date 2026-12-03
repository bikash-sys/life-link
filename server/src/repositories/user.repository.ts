import { randomUUID } from 'node:crypto';
import { IUserRepository, UserRecord, HospitalApprovalStatus, UserStats, UserFilterOptions } from '../types/user.types.js';
import { PrismaUserRepository } from './prismaUser.repository.js';
import { NotFoundError } from '../errors/appError.js';
import { RequestService } from '../services/request.service.js';

/**
 * In-Memory User Repository.
 *
 * ARCHITECTURAL NOTICE:
 * This in-memory implementation provides deterministic, isolated execution for unit test suites
 * and offline development without external database dependencies.
 */
export class InMemoryUserRepository implements IUserRepository {
  private users: Map<string, UserRecord> = new Map();

  public async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.email.toLowerCase() === normalized) {
        return { ...user };
      }
    }
    return null;
  }

  public async findByGoogleId(googleId: string): Promise<UserRecord | null> {
    for (const user of this.users.values()) {
      if (user.googleId && user.googleId === googleId) {
        return { ...user };
      }
    }
    return null;
  }

  public async findById(id: string): Promise<UserRecord | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  public async create(
    userData: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<UserRecord> {
    const now = new Date();
    const newUser: UserRecord = {
      id: randomUUID(),
      email: userData.email.trim().toLowerCase(),
      passwordHash: userData.passwordHash,
      googleId: userData.googleId ?? null,
      authProvider: userData.authProvider || 'LOCAL',
      fullName: userData.fullName.trim(),
      phone: userData.phone.trim(),
      role: userData.role,
      facilityId: userData.facilityId || null,
      hospitalName: userData.hospitalName || null,
      contactPerson: userData.contactPerson || null,
      address: userData.address || null,
      city: userData.city || null,
      approvalStatus: userData.approvalStatus || (userData.role === 'HOSPITAL' ? 'PENDING' : 'APPROVED'),
      rejectionReason: userData.rejectionReason || null,
      status: userData.status || 'ACTIVE',
      latitude: userData.latitude ?? null,
      longitude: userData.longitude ?? null,
      sheetUrl: userData.sheetUrl ?? null,
      sheetId: userData.sheetId ?? null,
      sheetMapping: userData.sheetMapping ?? null,
      createdAt: now,
      updatedAt: now,
    };

    this.users.set(newUser.id, newUser);
    return { ...newUser };
  }

  public async update(
    id: string,
    updates: Partial<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<UserRecord> {
    const existing = this.users.get(id);
    if (!existing) {
      throw new NotFoundError(`User with id ${id} not found`);
    }

    const updated: UserRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };

    this.users.set(id, updated);
    return { ...updated };
  }

  public async delete(id: string): Promise<boolean> {
    return this.users.delete(id);
  }

  public async findUsers(filter?: UserFilterOptions): Promise<{ data: UserRecord[]; total: number }> {
    let list = Array.from(this.users.values());
    if (filter?.role) {
      list = list.filter((u) => u.role === filter.role);
    }
    if (filter?.status) {
      list = list.filter((u) => (u.status || 'ACTIVE') === filter.status);
    }
    if (filter?.approvalStatus) {
      list = list.filter((u) => u.approvalStatus === filter.approvalStatus);
    }
    if (filter?.createdFrom) {
      const from = new Date(filter.createdFrom);
      list = list.filter((u) => u.createdAt >= from);
    }
    if (filter?.createdTo) {
      const to = new Date(filter.createdTo);
      to.setHours(23, 59, 59, 999);
      list = list.filter((u) => u.createdAt <= to);
    }
    if (filter?.search && filter.search.trim()) {
      const term = filter.search.trim().toLowerCase();
      list = list.filter(
        (u) =>
          u.fullName.toLowerCase().includes(term) ||
          u.email.toLowerCase().includes(term) ||
          u.phone.toLowerCase().includes(term) ||
          u.id.toLowerCase().includes(term) ||
          (u.hospitalName && u.hospitalName.toLowerCase().includes(term))
      );
    }

    list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const total = list.length;
    const offset = filter?.offset ?? 0;
    const limit = filter?.limit ?? 50;
    const data = list.slice(offset, offset + limit).map((u) => ({ ...u }));

    return { data, total };
  }

  public async findHospitals(status?: HospitalApprovalStatus): Promise<UserRecord[]> {
    const results: UserRecord[] = [];
    for (const user of this.users.values()) {
      if (user.role === 'HOSPITAL') {
        if (!status || user.approvalStatus === status) {
          results.push({ ...user });
        }
      }
    }
    return results.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public async getStats(): Promise<UserStats> {
    let totalUsers = 0;
    let totalHospitals = 0;
    let pendingHospitals = 0;
    let approvedHospitals = 0;
    let rejectedHospitals = 0;

    for (const user of this.users.values()) {
      if (user.role === 'USER') {
        totalUsers++;
      } else if (user.role === 'HOSPITAL') {
        totalHospitals++;
        if (user.approvalStatus === 'PENDING') {
          pendingHospitals++;
        } else if (user.approvalStatus === 'APPROVED') {
          approvedHospitals++;
        } else if (user.approvalStatus === 'REJECTED') {
          rejectedHospitals++;
        }
      }
    }

    const reqs = Array.from(RequestService.requestsStore.values());
    const totalRequests = reqs.length;
    const pendingRequests = reqs.filter((r) => r.status === 'PENDING').length;
    const urgentRequests = reqs.filter((r) => r.urgency === 'URGENT' || r.urgency === 'CRITICAL').length;
    const completedRequests = reqs.filter((r) => r.status === 'FULFILLED').length;
    const bloodRequests = reqs.filter((r) => r.requestType === 'BLOOD').length;
    const medicineRequests = reqs.filter((r) => r.requestType === 'MEDICINE').length;

    return {
      totalUsers,
      totalHospitals,
      pendingHospitals,
      approvedHospitals,
      rejectedHospitals,
      totalRequests,
      pendingRequests,
      urgentRequests,
      completedRequests,
      bloodRequests,
      medicineRequests,
    };
  }

  public async clear(): Promise<void> {
    this.users.clear();
  }
}

/**
 * Switchable User Repository.
 * Delegates to PrismaUserRepository when STORAGE_DRIVER === 'postgres',
 * falling back to InMemoryUserRepository for unit tests and offline workflows.
 */
export class SwitchableUserRepository implements IUserRepository {
  private inMemory = new InMemoryUserRepository();
  private prismaRepo = new PrismaUserRepository();

  private get active(): IUserRepository {
    if (process.env.STORAGE_DRIVER === 'postgres') {
      return this.prismaRepo;
    }
    return this.inMemory;
  }

  public async findByEmail(email: string): Promise<UserRecord | null> {
    return this.active.findByEmail(email);
  }

  public async findByGoogleId(googleId: string): Promise<UserRecord | null> {
    return this.active.findByGoogleId(googleId);
  }

  public async findById(id: string): Promise<UserRecord | null> {
    return this.active.findById(id);
  }

  public async create(
    userData: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<UserRecord> {
    return this.active.create(userData);
  }

  public async update(
    id: string,
    updates: Partial<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<UserRecord> {
    return this.active.update(id, updates);
  }

  public async delete(id: string): Promise<boolean> {
    return this.active.delete(id);
  }

  public async findUsers(filter?: UserFilterOptions): Promise<{ data: UserRecord[]; total: number }> {
    return this.active.findUsers(filter);
  }

  public async findHospitals(status?: HospitalApprovalStatus): Promise<UserRecord[]> {
    return this.active.findHospitals(status);
  }

  public async getStats(): Promise<UserStats> {
    return this.active.getStats();
  }

  public async clear(): Promise<void> {
    return this.active.clear();
  }
}

export const userRepository = new SwitchableUserRepository();
