import { IUserRepository, UserRecord, HospitalApprovalStatus, UserStats, UserFilterOptions, AccountStatus } from '../types/user.types.js';
import { getPrismaClient } from '../db/prisma.js';

export class PrismaUserRepository implements IUserRepository {
  private get prisma() {
    return getPrismaClient();
  }

  private mapUser(user: any): UserRecord {
    return {
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      googleId: user.googleId ?? null,
      authProvider: (user.authProvider as 'LOCAL' | 'GOOGLE') || 'LOCAL',
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      status: (user.status as AccountStatus) || 'ACTIVE',
      facilityId: user.facilityId,
      hospitalName: user.hospitalName,
      contactPerson: user.contactPerson,
      address: user.address,
      city: user.city ?? null,
      approvalStatus: user.approvalStatus,
      rejectionReason: user.rejectionReason,
      latitude: user.latitude !== null && user.latitude !== undefined ? Number(user.latitude) : null,
      longitude: user.longitude !== null && user.longitude !== undefined ? Number(user.longitude) : null,
      sheetUrl: user.sheetUrl ?? null,
      sheetId: user.sheetId ?? null,
      sheetMapping: user.sheetMapping ?? null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  public async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalized },
    });
    if (!user) return null;
    return this.mapUser(user);
  }

  public async findByGoogleId(googleId: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { googleId },
    });
    if (!user) return null;
    return this.mapUser(user);
  }

  public async findById(id: string): Promise<UserRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });
    if (!user) return null;
    return this.mapUser(user);
  }

  public async create(
    userData: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<UserRecord> {
    const user = await this.prisma.user.create({
      data: {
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
        sheetMapping: userData.sheetMapping ?? undefined,
      },
    });
    return this.mapUser(user);
  }

  public async update(
    id: string,
    updates: Partial<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<UserRecord> {
    const user = await this.prisma.user.update({
      where: { id },
      data: updates,
    });
    return this.mapUser(user);
  }

  public async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.user.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  public async findUsers(filter?: UserFilterOptions): Promise<{ data: UserRecord[]; total: number }> {
    const where: any = {};
    if (filter?.role) {
      where.role = filter.role;
    }
    if (filter?.status) {
      where.status = filter.status;
    }
    if (filter?.approvalStatus) {
      where.approvalStatus = filter.approvalStatus;
    }
    if (filter?.createdFrom || filter?.createdTo) {
      where.createdAt = {};
      if (filter.createdFrom) {
        where.createdAt.gte = new Date(filter.createdFrom);
      }
      if (filter.createdTo) {
        const end = new Date(filter.createdTo);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }
    if (filter?.search && filter.search.trim()) {
      const term = filter.search.trim();
      where.OR = [
        { fullName: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { phone: { contains: term, mode: 'insensitive' } },
        { hospitalName: { contains: term, mode: 'insensitive' } },
      ];
      if (/^[0-9a-f-]{36}$/i.test(term)) {
        where.OR.push({ id: term });
      }
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: filter?.offset ?? 0,
        take: filter?.limit ?? 50,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: users.map((u) => this.mapUser(u)),
      total,
    };
  }

  public async findHospitals(status?: HospitalApprovalStatus): Promise<UserRecord[]> {
    const users = await this.prisma.user.findMany({
      where: {
        role: 'HOSPITAL',
        ...(status ? { approvalStatus: status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map((u) => this.mapUser(u));
  }

  public async getStats(): Promise<UserStats> {
    const [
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
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: 'USER' } }),
      this.prisma.user.count({ where: { role: 'HOSPITAL' } }),
      this.prisma.user.count({ where: { role: 'HOSPITAL', approvalStatus: 'PENDING' } }),
      this.prisma.user.count({ where: { role: 'HOSPITAL', approvalStatus: 'APPROVED' } }),
      this.prisma.user.count({ where: { role: 'HOSPITAL', approvalStatus: 'REJECTED' } }),
      this.prisma.request.count(),
      this.prisma.request.count({ where: { status: 'PENDING' } }),
      this.prisma.request.count({ where: { urgency: { in: ['URGENT', 'CRITICAL'] } } }),
      this.prisma.request.count({ where: { status: 'FULFILLED' } }),
      this.prisma.request.count({ where: { requestType: 'BLOOD' } }),
      this.prisma.request.count({ where: { requestType: 'MEDICINE' } }),
    ]);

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
    await this.prisma.user.deleteMany({});
  }
}
