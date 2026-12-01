import { IUserRepository, SafeUser, UserRecord, HospitalApprovalStatus, UserStats } from '../types/user.types.js';
import { userRepository } from '../repositories/user.repository.js';
import { RegisterInput, LoginInput, RegisterHospitalInput, UpdateProfileInput } from '../validators/auth.validator.js';
import { hashPassword, verifyPassword } from '../utils/password.util.js';
import { signToken } from '../utils/jwt.util.js';
import {
  ConflictError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
} from '../errors/appError.js';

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

    const created = await this.userRepo.create({
      email: normalizedEmail,
      passwordHash,
      fullName: input.hospitalName.trim(),
      phone: input.phone.trim(),
      role: 'HOSPITAL',
      facilityId: null,
      hospitalName: input.hospitalName.trim(),
      contactPerson: input.contactPerson.trim(),
      address: input.address.trim(),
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

    // Role-based status enforcement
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

    const updated = await this.userRepo.update(id, {
      approvalStatus: 'APPROVED',
      rejectionReason: null,
    });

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
   * Updates editable account profile fields without permitting role or status changes.
   */
  public async updateUserProfile(
    userId: string,
    updates: UpdateProfileInput
  ): Promise<SafeUser> {
    const existing = await this.userRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError('User account not found');
    }

    const updated = await this.userRepo.update(userId, {
      ...(updates.fullName !== undefined ? { fullName: updates.fullName } : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
      ...(updates.contactPerson !== undefined ? { contactPerson: updates.contactPerson } : {}),
      ...(updates.address !== undefined ? { address: updates.address } : {}),
    });

    return this.toSafeUser(updated);
  }

  /**
   * Verifies the current password and updates to a new securely hashed password.
   */
  public async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const existing = await this.userRepo.findById(userId);
    if (!existing) {
      throw new NotFoundError('User account not found');
    }

    const isCurrentValid = verifyPassword(currentPassword, existing.passwordHash);
    if (!isCurrentValid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const newHash = hashPassword(newPassword);
    await this.userRepo.update(userId, { passwordHash: newHash });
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
