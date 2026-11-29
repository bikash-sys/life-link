import { IUserRepository, UserRecord, HospitalApprovalStatus, UserStats } from '../types/user.types.js';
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
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
      facilityId: user.facilityId,
      hospitalName: user.hospitalName,
      contactPerson: user.contactPerson,
      address: user.address,
      approvalStatus: user.approvalStatus,
      rejectionReason: user.rejectionReason,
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
        fullName: userData.fullName.trim(),
        phone: userData.phone.trim(),
        role: userData.role,
        facilityId: userData.facilityId || null,
        hospitalName: userData.hospitalName || null,
        contactPerson: userData.contactPerson || null,
        address: userData.address || null,
        approvalStatus: userData.approvalStatus || (userData.role === 'HOSPITAL' ? 'PENDING' : 'APPROVED'),
        rejectionReason: userData.rejectionReason || null,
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
    const [totalUsers, totalHospitals, pendingHospitals, approvedHospitals, rejectedHospitals] = await Promise.all([
      this.prisma.user.count({ where: { role: 'USER' } }),
      this.prisma.user.count({ where: { role: 'HOSPITAL' } }),
      this.prisma.user.count({ where: { role: 'HOSPITAL', approvalStatus: 'PENDING' } }),
      this.prisma.user.count({ where: { role: 'HOSPITAL', approvalStatus: 'APPROVED' } }),
      this.prisma.user.count({ where: { role: 'HOSPITAL', approvalStatus: 'REJECTED' } }),
    ]);

    return {
      totalUsers,
      totalHospitals,
      pendingHospitals,
      approvedHospitals,
      rejectedHospitals,
    };
  }

  public async clear(): Promise<void> {
    await this.prisma.user.deleteMany({});
  }
}
