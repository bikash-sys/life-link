import { randomUUID } from 'node:crypto';
import { IUserRepository, UserRecord, HospitalApprovalStatus } from '../types/user.types.js';
import { PrismaUserRepository } from './prismaUser.repository.js';
import { NotFoundError } from '../errors/appError.js';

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
      fullName: userData.fullName.trim(),
      phone: userData.phone.trim(),
      role: userData.role,
      facilityId: userData.facilityId || null,
      hospitalName: userData.hospitalName || null,
      contactPerson: userData.contactPerson || null,
      address: userData.address || null,
      approvalStatus: userData.approvalStatus || (userData.role === 'HOSPITAL' ? 'PENDING' : 'APPROVED'),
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

  public async findHospitals(status?: HospitalApprovalStatus): Promise<UserRecord[]> {
    return this.active.findHospitals(status);
  }

  public async clear(): Promise<void> {
    return this.active.clear();
  }
}

export const userRepository = new SwitchableUserRepository();
