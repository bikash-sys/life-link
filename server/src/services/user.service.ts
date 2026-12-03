import { randomBytes } from 'node:crypto';
import { IUserRepository, SafeUser, UserRecord, HospitalApprovalStatus, UserStats } from '../types/user.types.js';
import { verifyGoogleIdToken } from './googleAuth.service.js';
import { userRepository } from '../repositories/user.repository.js';
import { RegisterInput, LoginInput, RegisterHospitalInput } from '../validators/auth.validator.js';
import { hashPassword, verifyPassword } from '../utils/password.util.js';
import { signToken } from '../utils/jwt.util.js';
import {
  ConflictError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  BadRequestError,
} from '../errors/appError.js';
import { geocodeAddress } from './geocoding.service.js';
import { parseGoogleSheetUrl, googleSheetsService } from './googleSheets.service.js';

export class UserService {
  constructor(private userRepo: IUserRepository = userRepository) {}

  /**
   * Converts a database UserRecord into a public SafeUser, ensuring passwordHash is excluded.
   */
  private toSafeUser(user: UserRecord): SafeUser {
    const { passwordHash: _hash, ...safeUser } = user;
    return safeUser;
  }

  /**
   * Resolves the configured predefined admin email from environment.
   */
  public getAdminEmail(): string {
    return (process.env.ADMIN_EMAIL || 'bikjha2007@gmail.com').trim().toLowerCase();
  }

  /**
   * Bootstraps the predefined system admin account.
   * Ensures idempotency: will not duplicate if already exists.
   * Safely updates credentials and status if already present.
   */
  public async bootstrapAdminAccount(): Promise<SafeUser> {
    const adminEmail = this.getAdminEmail();
    const adminPassword = process.env.ADMIN_PASSWORD || 'Bikash123';

    const existing = await this.userRepo.findByEmail(adminEmail);
    if (existing) {
      const isPasswordValid = verifyPassword(adminPassword, existing.passwordHash);
      if (existing.role !== 'ADMIN' || existing.approvalStatus !== 'APPROVED' || !isPasswordValid) {
        const updated = await this.userRepo.update(existing.id, {
          role: 'ADMIN',
          approvalStatus: 'APPROVED',
          passwordHash: hashPassword(adminPassword),
        });
        return this.toSafeUser(updated);
      }
      return this.toSafeUser(existing);
    }

    const passwordHash = hashPassword(adminPassword);
    const created = await this.userRepo.create({
      email: adminEmail,
      passwordHash,
      fullName: 'Platform Administrator',
      phone: '+977-9800000000',
      role: 'ADMIN',
      facilityId: null,
      hospitalName: null,
      contactPerson: null,
      address: null,
      city: null,
      approvalStatus: 'APPROVED',
      rejectionReason: null,
    });

    return this.toSafeUser(created);
  }

  /**
   * Registers a new user with secure password hashing and default USER role.
   * Public registration attempts to claim ADMIN, HOSPITAL, or FACILITY_STAFF roles are strictly rejected.
   */
  public async register(
    input: RegisterInput
  ): Promise<{ user: SafeUser; token: string }> {
    // Prevent unauthorized privilege self-assignment
    if (input.role && input.role !== 'USER') {
      throw new ForbiddenError(
        'Public registration cannot assign administrative, hospital, or staff roles.'
      );
    }

    const normalizedEmail = input.email.trim().toLowerCase();

    // Check for email collisions
    const existingUser = await this.userRepo.findByEmail(normalizedEmail);
    if (existingUser) {
      throw new ConflictError('A user with this email address already exists');
    }

    // Cryptographic hash of plaintext password
    const passwordHash = hashPassword(input.password);

    // Persist new user with default USER role and APPROVED status
    const created = await this.userRepo.create({
      email: normalizedEmail,
      passwordHash,
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      role: 'USER',
      facilityId: null,
      hospitalName: null,
      contactPerson: null,
      address: null,
      city: input.city?.trim() || null,
      approvalStatus: 'APPROVED',
      rejectionReason: null,
    });

    const safeUser = this.toSafeUser(created);

    // Issue standard cryptographic JWT token
    const token = signToken({
      id: safeUser.id,
      email: safeUser.email,
      role: safeUser.role,
      facilityId: safeUser.facilityId,
      hospitalName: safeUser.hospitalName,
      approvalStatus: safeUser.approvalStatus,
    });

    return { user: safeUser, token };
  }

  /**
   * Registers a new hospital with PENDING approval status.
   * Tokens are NOT issued upon hospital registration until approved by an administrator.
   */
  public async registerHospital(
    input: RegisterHospitalInput
  ): Promise<{ message: string; hospital: SafeUser }> {
    const normalizedEmail = input.email.trim().toLowerCase();

    // Check for email collisions
    const existingUser = await this.userRepo.findByEmail(normalizedEmail);
    if (existingUser) {
      throw new ConflictError('A user with this email address already exists');
    }

    const passwordHash = hashPassword(input.password);

    const fullAddress = [
      input.address.trim(),
      input.city?.trim(),
      input.state?.trim(),
      input.postalCode?.trim(),
    ]
      .filter(Boolean)
      .join(', ');

    let sheetUrl: string | null = null;
    let sheetId: string | null = null;
    if (input.sheetUrl && input.sheetUrl.trim().length > 0) {
      const parsed = parseGoogleSheetUrl(input.sheetUrl);
      sheetUrl = parsed.normalizedUrl;
      sheetId = parsed.sheetId;
    } else if (process.env.NODE_ENV !== 'test') {
      throw new BadRequestError(
        'A public-view Google Sheets inventory URL is required for hospital registration'
      );
    }

    let latitude: number | null = input.latitude ?? null;
    let longitude: number | null = input.longitude ?? null;
    if (latitude === null || longitude === null) {
      const geocoded = await geocodeAddress({
        address: input.address.trim(),
        city: input.city?.trim(),
        state: input.state?.trim(),
        postalCode: input.postalCode?.trim(),
      });
      if (geocoded) {
        latitude = geocoded.latitude;
        longitude = geocoded.longitude;
      }
    }

    const created = await this.userRepo.create({
      email: normalizedEmail,
      passwordHash,
      fullName: input.hospitalName.trim(),
      phone: input.phone.trim(),
      role: 'HOSPITAL',
      facilityId: null,
      hospitalName: input.hospitalName.trim(),
      contactPerson: input.contactPerson.trim(),
      address: fullAddress,
      city: input.city?.trim() || null,
      latitude,
      longitude,
      sheetUrl,
      sheetId,
      sheetMapping: input.sheetMapping ?? null,
      approvalStatus: 'PENDING',
      rejectionReason: null,
    });

    const safeUser = this.toSafeUser(created);

    return {
      message: 'Your hospital registration is pending admin approval.',
      hospital: safeUser,
    };
  }

  /**
   * Authenticates user credentials and issues a cryptographic JWT.
   * Enforces hospital approval states and predefined admin credential restrictions.
   */
  private enforceLoginEligibility(user: UserRecord): { user: SafeUser; token: string } {
    if ((user.status || 'ACTIVE') === 'SUSPENDED') {
      throw new ForbiddenError('Your account has been suspended. Please contact an administrator.');
    }

    if (user.role === 'HOSPITAL') {
      if (user.approvalStatus === 'PENDING') {
        throw new ForbiddenError('Your hospital registration is pending admin approval.');
      }
      if (user.approvalStatus === 'REJECTED') {
        const reasonMsg = user.rejectionReason
          ? `Your hospital account registration was rejected. Reason: ${user.rejectionReason}`
          : 'Your hospital account registration was rejected. Please contact administrator.';
        throw new ForbiddenError(reasonMsg);
      }
    }

    if (user.role === 'ADMIN') {
      const predefinedAdminEmail = this.getAdminEmail();
      if (user.email.toLowerCase() !== predefinedAdminEmail) {
        throw new ForbiddenError('Unauthorized administrator account access.');
      }
    }

    const safeUser = this.toSafeUser(user);

    const token = signToken({
      id: safeUser.id,
      email: safeUser.email,
      role: safeUser.role,
      facilityId: safeUser.facilityId,
      hospitalName: safeUser.hospitalName,
      approvalStatus: safeUser.approvalStatus,
    });

    return { user: safeUser, token };
  }

  public async login(
    input: LoginInput
  ): Promise<{ user: SafeUser; token: string }> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const user = await this.userRepo.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isValidPassword = verifyPassword(input.password, user.passwordHash);
    if (!isValidPassword) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.enforceLoginEligibility(user);
  }

  /**
   * Authenticates or registers a normal USER using a verified Google OIDC ID token.
   * Never trusts client-supplied email/role, never overwrites passwords, and prevents role escalation.
   */
  public async authenticateWithGoogle(
    idToken: string,
    verifier: typeof verifyGoogleIdToken = verifyGoogleIdToken
  ): Promise<{ user: SafeUser; token: string }> {
    const profile = await verifier(idToken);

    let user = await this.userRepo.findByGoogleId(profile.googleId);

    if (!user) {
      const existingByEmail = await this.userRepo.findByEmail(profile.email);
      if (existingByEmail) {
        if (existingByEmail.googleId && existingByEmail.googleId !== profile.googleId) {
          throw new ConflictError('This email address is already linked to a different Google account.');
        }
        // Safely link Google identity without modifying passwordHash or role
        user = await this.userRepo.update(existingByEmail.id, {
          googleId: profile.googleId,
        });
      } else {
        // New Google users always get normal USER role only
        const unguessableHash = hashPassword(randomBytes(32).toString('hex'));
        user = await this.userRepo.create({
          email: profile.email,
          passwordHash: unguessableHash,
          googleId: profile.googleId,
          authProvider: 'GOOGLE',
          fullName: profile.fullName,
          phone: 'Not provided',
          role: 'USER',
          facilityId: null,
          hospitalName: null,
          contactPerson: null,
          address: null,
          city: null,
          approvalStatus: 'APPROVED',
          rejectionReason: null,
        });
      }
    }

    return this.enforceLoginEligibility(user);
  }

  /**
   * Retrieves hospital applications, optionally filtered by approval status and search term.
   */
  public async listHospitalApplications(
    status?: HospitalApprovalStatus,
    search?: string
  ): Promise<SafeUser[]> {
    let hospitals = await this.userRepo.findHospitals(status);
    if (search && search.trim()) {
      const term = search.trim().toLowerCase();
      hospitals = hospitals.filter(
        (h) =>
          h.hospitalName?.toLowerCase().includes(term) ||
          h.email.toLowerCase().includes(term) ||
          h.contactPerson?.toLowerCase().includes(term) ||
          h.phone.toLowerCase().includes(term) ||
          h.address?.toLowerCase().includes(term)
      );
    }
    return hospitals.map((h) => this.toSafeUser(h));
  }

  /**
   * Approves a hospital account application.
   */
  public async approveHospital(id: string): Promise<SafeUser> {
    const user = await this.userRepo.findById(id);
    if (!user) {
      throw new NotFoundError('Hospital application not found');
    }
    if (user.role !== 'HOSPITAL') {
      throw new ForbiddenError('Requested account is not a hospital account');
    }

    let facilityId = user.facilityId;

    if (process.env.STORAGE_DRIVER === 'postgres') {
      const { getPrismaClient } = await import('../db/prisma.js');
      const prisma = getPrismaClient();

      if (!facilityId) {
        const addressParts = (user.address || '').split(',').map((s) => s.trim());
        const city = addressParts.length >= 2 ? addressParts[1] : addressParts[0] || 'Unknown';
        const state = addressParts.length >= 3 ? addressParts[2] : 'Nepal';

        const createdFacility = await prisma.facility.create({
          data: {
            name: user.hospitalName || user.fullName,
            facilityType: 'HOSPITAL',
            address: user.address || '',
            city,
            state,
            contactPhone: user.phone || '',
            contactEmail: user.email,
            latitude: user.latitude ?? null,
            longitude: user.longitude ?? null,
            sheetUrl: user.sheetUrl ?? null,
            sheetId: user.sheetId ?? null,
            sheetMapping: (user.sheetMapping as any) ?? undefined,
            syncStatus: user.sheetUrl ? 'NEVER_SYNCED' : 'NEVER_SYNCED',
            isVerified: true,
          },
        });
        facilityId = createdFacility.id;
      } else {
        await prisma.facility.update({
          where: { id: facilityId },
          data: {
            isVerified: true,
            ...(user.sheetUrl ? { sheetUrl: user.sheetUrl, sheetId: user.sheetId } : {}),
            ...(user.sheetMapping ? { sheetMapping: user.sheetMapping as any } : {}),
            ...(user.latitude !== null && user.latitude !== undefined ? { latitude: user.latitude } : {}),
            ...(user.longitude !== null && user.longitude !== undefined ? { longitude: user.longitude } : {}),
          },
        });
      }
    }

    const updated = await this.userRepo.update(id, {
      approvalStatus: 'APPROVED',
      rejectionReason: null,
      facilityId,
    });

    if (process.env.STORAGE_DRIVER === 'postgres' && facilityId && user.sheetUrl) {
      await googleSheetsService.syncFacilityFromSheet(facilityId).catch(() => {});
    }

    return this.toSafeUser(updated);
  }

  /**
   * Rejects a hospital account application with an optional reason.
   */
  public async rejectHospital(id: string, reason?: string): Promise<SafeUser> {
    const user = await this.userRepo.findById(id);
    if (!user) {
      throw new NotFoundError('Hospital application not found');
    }
    if (user.role !== 'HOSPITAL') {
      throw new ForbiddenError('Requested account is not a hospital account');
    }

    const updated = await this.userRepo.update(id, {
      approvalStatus: 'REJECTED',
      rejectionReason: reason ? reason.trim() : null,
    });

    return this.toSafeUser(updated);
  }

  /**
   * Retrieves statistics for admin dashboard summary cards.
   */
  public async getAdminStats(): Promise<UserStats> {
    return this.userRepo.getStats();
  }

  /**
   * Retrieves full admin overview including recent requests and recent registrations.
   */
  public async getAdminOverview(): Promise<{
    stats: UserStats;
    recentRegistrations: SafeUser[];
    recentRequests: any[];
  }> {
    const [stats, usersRes] = await Promise.all([
      this.userRepo.getStats(),
      this.userRepo.findUsers({ limit: 8, offset: 0 }),
    ]);

    let recentRequests: any[] = [];
    if (process.env.STORAGE_DRIVER === 'postgres') {
      const { getPrismaClient } = await import('../db/prisma.js');
      const prisma = getPrismaClient();
      recentRequests = await prisma.request.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          requester: { select: { id: true, fullName: true, email: true } },
          facility: { select: { id: true, name: true, city: true } },
          items: {
            include: {
              bloodComponent: { select: { code: true, name: true } },
              medicine: { select: { name: true, strength: true } },
            },
          },
        },
      });
    } else {
      const { RequestService } = await import('./request.service.js');
      recentRequests = Array.from(RequestService.requestsStore.values())
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 8);
    }

    return {
      stats,
      recentRegistrations: usersRes.data.map((u) => this.toSafeUser(u)),
      recentRequests,
    };
  }

  /**
   * Retrieves user profile details by ID.
   */
  public async getUserProfile(userId: string): Promise<SafeUser> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User profile not found');
    }
    return this.toSafeUser(user);
  }

  /**
   * Admin: List users with search, filtering by role, status, and registration date, plus pagination.
   */
  public async listUsers(
    options?: import('../types/user.types.js').UserFilterOptions
  ): Promise<{ data: SafeUser[]; total: number }> {
    const res = await this.userRepo.findUsers(options);
    return {
      data: res.data.map((u) => this.toSafeUser(u)),
      total: res.total,
    };
  }

  /**
   * Admin: Get user details by ID including request history summary and recent requests.
   */
  public async getUserDetailsWithHistory(userId: string): Promise<{
    user: SafeUser;
    requestSummary: {
      total: number;
      pending: number;
      approved: number;
      rejected: number;
      completed: number;
      cancelled: number;
    };
    recentRequests: any[];
  }> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    let total = 0;
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let completed = 0;
    let cancelled = 0;
    let recentRequests: any[] = [];

    if (process.env.STORAGE_DRIVER === 'postgres') {
      const { getPrismaClient } = await import('../db/prisma.js');
      const prisma = getPrismaClient();
      const requests = await prisma.request.findMany({
        where: { requesterId: userId },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          items: {
            include: {
              bloodComponent: { select: { code: true, name: true } },
              medicine: { select: { name: true, strength: true } },
            },
          },
          facility: { select: { id: true, name: true, city: true } },
        },
      });

      recentRequests = requests;
      const counts = await prisma.request.groupBy({
        by: ['status'],
        where: { requesterId: userId },
        _count: { _all: true },
      });

      for (const c of counts) {
        const count = c._count._all;
        total += count;
        if (c.status === 'PENDING') pending += count;
        else if (c.status === 'APPROVED' || c.status === 'RESERVED') approved += count;
        else if (c.status === 'REJECTED') rejected += count;
        else if (c.status === 'FULFILLED') completed += count;
        else if (c.status === 'CANCELLED') cancelled += count;
      }
    } else {
      const { RequestService } = await import('./request.service.js');
      const userRequests = Array.from(RequestService.requestsStore.values())
        .filter((r) => r.requesterId === userId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      total = userRequests.length;
      recentRequests = userRequests.slice(0, 25);
      for (const r of userRequests) {
        if (r.status === 'PENDING') pending++;
        else if (r.status === 'APPROVED' || r.status === 'RESERVED') approved++;
        else if (r.status === 'REJECTED') rejected++;
        else if (r.status === 'FULFILLED') completed++;
        else if (r.status === 'CANCELLED') cancelled++;
      }
    }

    return {
      user: this.toSafeUser(user),
      requestSummary: { total, pending, approved, rejected, completed, cancelled },
      recentRequests,
    };
  }

  /**
   * Admin: Get hospital details, facility linkage, requests, and inventory summary.
   */
  public async getHospitalDetailsWithActivity(hospitalUserId: string): Promise<{
    hospital: SafeUser;
    facility: any | null;
    recentRequests: any[];
    bloodInventoryCount: number;
    medicineInventoryCount: number;
  }> {
    const user = await this.userRepo.findById(hospitalUserId);
    if (!user || user.role !== 'HOSPITAL') {
      throw new NotFoundError('Hospital account not found');
    }

    let facility: any | null = null;
    let recentRequests: any[] = [];
    let bloodInventoryCount = 0;
    let medicineInventoryCount = 0;

    if (process.env.STORAGE_DRIVER === 'postgres') {
      const { getPrismaClient } = await import('../db/prisma.js');
      const prisma = getPrismaClient();
      const targetFacId = user.facilityId;
      if (targetFacId) {
        facility = await prisma.facility.findUnique({ where: { id: targetFacId } });
        [recentRequests, bloodInventoryCount, medicineInventoryCount] = await Promise.all([
          prisma.request.findMany({
            where: { facilityId: targetFacId },
            orderBy: { createdAt: 'desc' },
            take: 15,
            include: {
              requester: { select: { id: true, fullName: true, email: true } },
              items: true,
            },
          }),
          prisma.bloodInventory.count({ where: { facilityId: targetFacId } }),
          prisma.medicineInventory.count({ where: { facilityId: targetFacId } }),
        ]);
      }
    }

    return {
      hospital: this.toSafeUser(user),
      facility,
      recentRequests,
      bloodInventoryCount,
      medicineInventoryCount,
    };
  }

  /**
   * Admin or Self: Update user profile info.
   * Prevents non-admins from changing roles, statuses, or hospital fields.
   * Prevents admin from demoting themselves or changing own status to SUSPENDED.
   */
  public async updateUser(
    targetUserId: string,
    updates: {
      fullName?: string;
      phone?: string;
      status?: 'ACTIVE' | 'SUSPENDED';
      role?: import('../types/auth.types.js').UserRole;
      hospitalName?: string;
      contactPerson?: string;
      address?: string;
    },
    actor: { id: string; role: import('../types/auth.types.js').UserRole }
  ): Promise<SafeUser> {
    const existing = await this.userRepo.findById(targetUserId);
    if (!existing) {
      throw new NotFoundError('User not found');
    }

    if (actor.role !== 'ADMIN' && actor.id !== targetUserId) {
      throw new ForbiddenError('You can only update your own profile');
    }

    const payload: Partial<Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt'>> = {};

    if (updates.fullName !== undefined && updates.fullName.trim().length >= 2) {
      payload.fullName = updates.fullName.trim();
    }
    if (updates.phone !== undefined && updates.phone.trim().length >= 7) {
      payload.phone = updates.phone.trim();
    }

    if (
      updates.status !== undefined ||
      updates.role !== undefined ||
      updates.hospitalName !== undefined ||
      updates.contactPerson !== undefined ||
      updates.address !== undefined
    ) {
      if (actor.role !== 'ADMIN') {
        throw new ForbiddenError('Only administrators can modify account status, role, or hospital metadata');
      }

      if (actor.id === targetUserId) {
        if (updates.role && updates.role !== 'ADMIN') {
          throw new ForbiddenError('Administrators cannot remove their own admin role');
        }
        if (updates.status && updates.status !== 'ACTIVE') {
          throw new ForbiddenError('Administrators cannot suspend their own account');
        }
      }

      if (updates.status) payload.status = updates.status;
      if (updates.role) payload.role = updates.role;
      if (updates.hospitalName !== undefined) payload.hospitalName = updates.hospitalName.trim();
      if (updates.contactPerson !== undefined) payload.contactPerson = updates.contactPerson.trim();
      if (updates.address !== undefined) payload.address = updates.address.trim();
    }

    const updated = await this.userRepo.update(targetUserId, payload);
    return this.toSafeUser(updated);
  }

  /**
   * Admin: Securely reset a user's password without exposing password hashes.
   */
  public async resetUserPassword(
    targetUserId: string,
    newPassword: string,
    actor: { id: string; role: import('../types/auth.types.js').UserRole }
  ): Promise<void> {
    if (actor.role !== 'ADMIN') {
      throw new ForbiddenError('Only administrators can reset user passwords');
    }
    if (!newPassword || newPassword.length < 8) {
      throw new ForbiddenError('New password must be at least 8 characters long');
    }
    const existing = await this.userRepo.findById(targetUserId);
    if (!existing) {
      throw new NotFoundError('User not found');
    }
    const passwordHash = hashPassword(newPassword);
    await this.userRepo.update(targetUserId, { passwordHash });
  }

  /**
   * Admin: Safe deletion of a user.
   * Blocks deleting self, other admin accounts, or users with active/non-terminal requests.
   */
  public async deleteUser(
    targetUserId: string,
    actor: { id: string; role: import('../types/auth.types.js').UserRole }
  ): Promise<void> {
    if (actor.role !== 'ADMIN') {
      throw new ForbiddenError('Only administrators can delete user accounts');
    }
    if (actor.id === targetUserId) {
      throw new ForbiddenError('Administrators cannot delete their own account');
    }
    const existing = await this.userRepo.findById(targetUserId);
    if (!existing) {
      throw new NotFoundError('User not found');
    }
    if (existing.role === 'ADMIN') {
      throw new ForbiddenError('Administrative accounts cannot be deleted');
    }

    if (process.env.STORAGE_DRIVER === 'postgres') {
      const { getPrismaClient } = await import('../db/prisma.js');
      const prisma = getPrismaClient();
      const activeRequests = await prisma.request.count({
        where: {
          requesterId: targetUserId,
          status: { in: ['PENDING', 'APPROVED', 'RESERVED', 'PARTIALLY_FULFILLED'] },
        },
      });
      if (activeRequests > 0) {
        throw new ConflictError(
          'Cannot delete user with active pending/approved/reserved requests. Suspend the account or resolve requests first.'
        );
      }
    }

    await this.userRepo.delete(targetUserId);
  }

  /**
   * Self-service: Change password after verifying current password.
   */
  public async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const isValid = verifyPassword(currentPassword, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const passwordHash = hashPassword(newPassword);
    await this.userRepo.update(userId, { passwordHash });
  }

  /**
   * Test helper to clear user records for test suite isolation and re-seed admin.
   */
  public async resetStore(): Promise<void> {
    await this.userRepo.clear();
    await this.bootstrapAdminAccount();
  }
}

export const userService = new UserService();
// Ensure predefined admin account is bootstrapped
void userService.bootstrapAdminAccount();
