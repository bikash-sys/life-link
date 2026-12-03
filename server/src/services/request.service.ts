import { randomUUID } from 'node:crypto';
import { AuthUser } from '../types/auth.types.js';
import { BloodGroup } from '../types/inventory.types.js';
import { PaginatedResult } from '../types/facility.types.js';
import {
  RequestFilterOptions,
  RequestItemRecord,
  RequestRecord,
  RequestScope,
  RequestStatus,
  RequestStatusHistoryRecord,
  RequestTransactionRecord,
  UrgencyLevel,
} from '../types/request.types.js';
import { CreateRequestInput, FulfilRequestInput } from '../validators/request.validator.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/appError.js';
import { getPrismaClient } from '../db/prisma.js';
import { FacilityService } from './facility.service.js';
import { InventoryService } from './inventory.service.js';
import { BloodCompatibilityService } from './bloodCompatibility.service.js';
import { userRepository } from '../repositories/user.repository.js';

export function normalizeCity(city?: string | null): string | null {
  const cleaned = (city || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return cleaned || null;
}

const bloodGroupToPrisma: Record<BloodGroup, string> = {
  'A+': 'A_POS',
  'A-': 'A_NEG',
  'B+': 'B_POS',
  'B-': 'B_NEG',
  'AB+': 'AB_POS',
  'AB-': 'AB_NEG',
  'O+': 'O_POS',
  'O-': 'O_NEG',
};

const prismaToBloodGroup: Record<string, BloodGroup> = {
  A_POS: 'A+',
  A_NEG: 'A-',
  B_POS: 'B+',
  B_NEG: 'B-',
  AB_POS: 'AB+',
  AB_NEG: 'AB-',
  O_POS: 'O+',
  O_NEG: 'O-',
  'A+': 'A+',
  'A-': 'A-',
  'B+': 'B+',
  'B-': 'B-',
  'AB+': 'AB+',
  'AB-': 'AB-',
  'O+': 'O+',
  'O-': 'O-',
};

const URGENCY_RANK: Record<UrgencyLevel, number> = {
  CRITICAL: 3,
  URGENT: 2,
  NORMAL: 1,
};

export class RequestService {
  public static requestsStore: Map<string, RequestRecord> = new Map();
  private static statusHistoryStore: Map<string, RequestStatusHistoryRecord[]> = new Map();
  private static transactionsStore: Map<string, RequestTransactionRecord[]> = new Map();
  private static idempotencyKeysStore: Set<string> = new Set();
  private static sequenceCounter = 1;

  private facilityService = new FacilityService();
  private inventoryService = new InventoryService();

  private static isPostgres(): boolean {
    return process.env.STORAGE_DRIVER === 'postgres';
  }

  public static resetStores(): void {
    RequestService.requestsStore.clear();
    RequestService.statusHistoryStore.clear();
    RequestService.transactionsStore.clear();
    RequestService.idempotencyKeysStore.clear();
    RequestService.sequenceCounter = 1;
  }

  private static generateRequestNumber(): string {
    const year = new Date().getFullYear();
    const seq = String(RequestService.sequenceCounter++).padStart(4, '0');
    const suffix = randomUUID().slice(0, 4).toUpperCase();
    return `REQ-${year}-${seq}-${suffix}`;
  }

  private static isDateExpired(dateStr: string): boolean {
    const today = new Date().toISOString().split('T')[0];
    return dateStr < today;
  }

  private async getActorFacilityCity(actor: AuthUser): Promise<string | null> {
    if (!actor.facilityId) return null;
    try {
      const fac = await this.facilityService.getFacilityById(actor.facilityId);
      return normalizeCity(fac.city);
    } catch {
      return null;
    }
  }

  private async verifyFacilityStaffAccess(
    facilityId: string,
    actor: AuthUser,
    request?: RequestRecord
  ): Promise<void> {
    if (actor.role === 'ADMIN') return;
    if (actor.role !== 'FACILITY_STAFF' && actor.role !== 'HOSPITAL') {
      throw new ForbiddenError('Only facility staff or administrators can perform this action');
    }
    if (actor.role === 'HOSPITAL') {
      if (actor.approvalStatus && actor.approvalStatus !== 'APPROVED') {
        throw new ForbiddenError('Hospital account must be approved to manage facility requests');
      }
      if (!actor.facilityId) {
        throw new ForbiddenError('Hospital account is not linked to a facility');
      }
      if (request) {
        if (request.status === 'PENDING') {
          return;
        }
        if (request.facilityId !== actor.facilityId) {
          throw new ForbiddenError(
            'This request was accepted by another hospital. Only the accepting hospital can fulfil or update it.'
          );
        }
        return;
      }
      if (facilityId !== actor.facilityId) {
        throw new ForbiddenError('You are not authorized to manage requests for this facility');
      }
      return;
    }

    if (request && request.requestScope === 'NATIONWIDE') {
      return;
    }

    const facility = await this.facilityService.getFacilityById(facilityId);
    const isAssigned = actor.facilityId === facilityId;
    const isManager = facility.managerUserId === actor.id;
    if (!isAssigned && !isManager) {
      throw new ForbiddenError('You are not authorized to manage requests for this facility');
    }

    if (request && request.requestScope === 'LOCAL') {
      const actorCity = await this.getActorFacilityCity(actor);
      const reqCity = normalizeCity(request.requesterCity) || normalizeCity(request.facilityCity);
      if (actorCity && reqCity && actorCity !== reqCity) {
        throw new ForbiddenError('You are not authorized to manage a LOCAL request from another city');
      }
    }
  }

  private async verifyReadAccess(request: RequestRecord, actor: AuthUser): Promise<void> {
    if (actor.role === 'ADMIN') return;
    if (request.requesterId === actor.id) return;
    if (actor.role === 'HOSPITAL') {
      if (actor.approvalStatus && actor.approvalStatus !== 'APPROVED') {
        throw new ForbiddenError('Hospital account must be approved to access facility requests');
      }
      return;
    }
    if (actor.role === 'FACILITY_STAFF') {
      if (request.requestScope === 'NATIONWIDE') {
        return;
      }
      // LOCAL scope: enforce city match
      const actorCity = await this.getActorFacilityCity(actor);
      const reqCity = normalizeCity(request.requesterCity) || normalizeCity(request.facilityCity);
      if (actor.facilityId === request.facilityId) {
        if (!actorCity || !reqCity || actorCity === reqCity) return;
      }
      try {
        const facility = await this.facilityService.getFacilityById(request.facilityId);
        if (facility.managerUserId === actor.id) return;
      } catch {
        // Facility lookup failed; deny below
      }
    }
    throw new ForbiddenError('You do not have permission to access this request');
  }

  private mapPrismaRequest(raw: any): RequestRecord {
    const items: RequestItemRecord[] = (raw.items || []).map((item: any) => ({
      id: item.id,
      requestId: item.requestId,
      bloodComponentId: item.bloodComponentId ?? null,
      bloodComponentCode: item.bloodComponent?.code ?? null,
      bloodComponentName: item.bloodComponent?.name ?? null,
      bloodGroup: item.bloodGroup ? prismaToBloodGroup[item.bloodGroup] || item.bloodGroup : null,
      medicineId: item.medicineId ?? null,
      medicineName: item.medicine?.name ?? null,
      medicineGenericName: item.medicine?.genericName ?? null,
      medicineStrength: item.medicine?.strength ?? null,
      quantityRequested: item.quantityRequested,
      quantityReserved: item.quantityReserved,
      quantityFulfilled: item.quantityFulfilled,
    }));

    const statusHistory: RequestStatusHistoryRecord[] | undefined = raw.statusHistory
      ? raw.statusHistory.map((h: any) => ({
          id: h.id,
          requestId: h.requestId,
          fromStatus: h.fromStatus ?? null,
          toStatus: h.toStatus,
          changedByUserId: h.changedByUserId ?? null,
          notes: h.notes ?? null,
          createdAt: h.createdAt,
        }))
      : undefined;

    return {
      id: raw.id,
      requestNumber: raw.requestNumber,
      requesterId: raw.requesterId,
      requesterName: raw.requester?.fullName,
      requesterEmail: raw.requester?.email,
      facilityId: raw.facilityId,
      facilityName: raw.facility?.name,
      facilityCity: raw.facility?.city,
      requestType: raw.requestType,
      requestScope: (raw.requestScope as RequestScope) || 'LOCAL',
      requesterCity: raw.requesterCity ?? raw.facility?.city ?? null,
      normalizedCity: raw.normalizedCity ?? normalizeCity(raw.requesterCity ?? raw.facility?.city),
      urgency: raw.urgency,
      status: raw.status,
      clinicalNotes: raw.clinicalNotes ?? null,
      expiresAt: raw.expiresAt ?? null,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      items,
      statusHistory,
    };
  }

  public async createRequest(input: CreateRequestInput, actor: AuthUser): Promise<RequestRecord> {
    const facility = await this.facilityService.getFacilityById(input.facilityId);

    let componentName: string | null = null;
    let componentCode: string | null = null;
    let medicineName: string | null = null;
    let medicineGenericName: string | null = null;
    let medicineStrength: string | null = null;

    if (input.requestType === 'BLOOD') {
      const components = await this.inventoryService.listBloodComponents();
      const comp = components.find((c) => c.id === input.bloodComponentId);
      if (!comp) {
        throw new NotFoundError(`Blood component '${input.bloodComponentId}' was not found`);
      }
      componentName = comp.name;
      componentCode = comp.code;
    } else {
      const med = await this.inventoryService.getMedicineById(input.medicineId);
      medicineName = med.name;
      medicineGenericName = med.genericName;
      medicineStrength = med.strength;
    }

    // Revalidate current availability server-side for Google Sheets-linked facilities
    if (RequestService.isPostgres() && facility.sheetUrl) {
      const { googleSheetsService } = await import('./googleSheets.service.js');
      await googleSheetsService
        .syncFacilityFromSheet(facility.id, { throttleForSearch: true })
        .catch(() => {});

      const { MatchingService } = await import('./matching.service.js');
      const matcher = new MatchingService();
      if (input.requestType === 'BLOOD') {
        const res = await matcher.matchBloodInventory({
          bloodGroup: input.bloodGroup,
          componentCode: componentCode || undefined,
          quantity: input.quantity,
          verifiedOnly: false,
        });
        const facMatch = res.matches.find((m) => m.facilityId === facility.id);
        if (!facMatch || facMatch.totalAvailableUnits <= 0) {
          throw new ConflictError(
            'Selected hospital currently has no available stock for this blood request based on latest inventory sync.'
          );
        }
      } else {
        const res = await matcher.matchMedicineInventory({
          medicineId: input.medicineId,
          quantity: input.quantity,
          allowPartial: true,
          verifiedOnly: false,
        });
        const facMatch = res.matches.find((m) => m.facilityId === facility.id);
        if (!facMatch || facMatch.totalAvailableUnits <= 0) {
          throw new ConflictError(
            'Selected hospital currently has no available stock for this medicine based on latest inventory sync.'
          );
        }
      }
    }

    const requestNumber = RequestService.generateRequestNumber();
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;

    // Resolve request scope & trusted city (never let frontend spoof a different city over profile city)
    const requestScope: RequestScope = input.requestScope || 'LOCAL';
    const profileUser = await userRepository.findById(actor.id).catch(() => null);
    const profileCity = profileUser?.city?.trim() || null;
    const submittedCity = input.requesterCity?.trim() || null;

    let requesterCity: string | null = profileCity || submittedCity || null;
    if (requestScope === 'LOCAL' && !requesterCity) {
      if (input.requestScope === 'LOCAL') {
        throw new BadRequestError(
          'Your city is required to submit a LOCAL request. Please provide your city or update your profile.'
        );
      }
      // Legacy callers omitting requestScope fall back to target facility city
      requesterCity = facility.city || null;
    }
    const normalizedCity = normalizeCity(requesterCity);

    if (RequestService.isPostgres()) {
      const prisma = getPrismaClient();
      const created = await prisma.$transaction(async (tx) => {
        const req = await tx.request.create({
          data: {
            requestNumber,
            requesterId: actor.id,
            facilityId: input.facilityId,
            requestType: input.requestType,
            requestScope,
            requesterCity,
            normalizedCity,
            urgency: input.urgency,
            status: 'PENDING',
            clinicalNotes: input.clinicalNotes ?? null,
            expiresAt,
            items: {
              create:
                input.requestType === 'BLOOD'
                  ? {
                      bloodComponentId: input.bloodComponentId,
                      bloodGroup: bloodGroupToPrisma[input.bloodGroup] as any,
                      quantityRequested: input.quantity,
                    }
                  : {
                      medicineId: input.medicineId,
                      quantityRequested: input.quantity,
                    },
            },
            statusHistory: {
              create: {
                fromStatus: null,
                toStatus: 'PENDING',
                changedByUserId: actor.id,
                notes: 'Request submitted',
              },
            },
          },
          include: {
            facility: { select: { name: true, city: true } },
            requester: { select: { fullName: true, email: true } },
            items: {
              include: {
                bloodComponent: true,
                medicine: true,
              },
            },
            statusHistory: { orderBy: { createdAt: 'asc' } },
          },
        });

        await tx.auditLog.create({
          data: {
            entityType: 'REQUEST',
            entityId: req.id,
            actorId: actor.id,
            action: 'CREATE_REQUEST',
            details: {
              requestNumber,
              requestType: input.requestType,
              facilityId: input.facilityId,
              quantity: input.quantity,
            },
          },
        });

        return req;
      });

      return this.mapPrismaRequest(created);
    }

    const now = new Date();
    const requestId = randomUUID();
    const itemId = randomUUID();

    const item: RequestItemRecord = {
      id: itemId,
      requestId,
      bloodComponentId: input.requestType === 'BLOOD' ? input.bloodComponentId : null,
      bloodComponentCode: componentCode,
      bloodComponentName: componentName,
      bloodGroup: input.requestType === 'BLOOD' ? input.bloodGroup : null,
      medicineId: input.requestType === 'MEDICINE' ? input.medicineId : null,
      medicineName,
      medicineGenericName,
      medicineStrength,
      quantityRequested: input.quantity,
      quantityReserved: 0,
      quantityFulfilled: 0,
    };

    const historyEntry: RequestStatusHistoryRecord = {
      id: randomUUID(),
      requestId,
      fromStatus: null,
      toStatus: 'PENDING',
      changedByUserId: actor.id,
      notes: 'Request submitted',
      createdAt: now,
    };

    const record: RequestRecord = {
      id: requestId,
      requestNumber,
      requesterId: actor.id,
      requesterEmail: actor.email,
      facilityId: input.facilityId,
      facilityName: facility.name,
      facilityCity: facility.city,
      requestType: input.requestType,
      requestScope,
      requesterCity,
      normalizedCity,
      urgency: input.urgency,
      status: 'PENDING',
      clinicalNotes: input.clinicalNotes ?? null,
      expiresAt,
      createdAt: now,
      updatedAt: now,
      items: [item],
    };

    RequestService.requestsStore.set(requestId, record);
    RequestService.statusHistoryStore.set(requestId, [historyEntry]);
    RequestService.transactionsStore.set(requestId, []);

    return {
      ...record,
      statusHistory: [historyEntry],
      transactions: [],
    };
  }

  public async listRequests(
    filters: RequestFilterOptions,
    actor: AuthUser
  ): Promise<PaginatedResult<RequestRecord>> {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const sortBy = filters.sortBy || 'createdAt';
    const sortOrder = filters.sortOrder || 'desc';

    // Determine effective visibility scope
    let effectiveRequesterId: string | undefined;
    let effectiveFacilityId: string | undefined = filters.facilityId;
    let actorFacilityCity: string | null = null;

    if (actor.role === 'USER') {
      effectiveRequesterId = actor.id;
    } else if (actor.role === 'FACILITY_STAFF' || actor.role === 'HOSPITAL') {
      if (actor.role === 'HOSPITAL' && actor.approvalStatus && actor.approvalStatus !== 'APPROVED') {
        throw new ForbiddenError('Hospital account must be approved to access facility requests');
      }
      if (filters.scope === 'mine') {
        effectiveRequesterId = actor.id;
      } else {
        if (filters.facilityId) {
          await this.verifyFacilityStaffAccess(filters.facilityId, actor);
        } else if (filters.scope === 'facility' && !actor.facilityId) {
          throw new ForbiddenError('Staff account is not assigned to a facility');
        }
        actorFacilityCity = await this.getActorFacilityCity(actor);
        effectiveFacilityId = filters.facilityId || actor.facilityId || undefined;
      }
    }

    if (RequestService.isPostgres()) {
      const prisma = getPrismaClient();
      const where: Record<string, unknown> = {};

      if (effectiveRequesterId) {
        where.requesterId = effectiveRequesterId;
      } else if (actor.role === 'HOSPITAL') {
        // Global request visibility: approved hospitals see all user requests across LifeLink
      } else if (actor.role === 'FACILITY_STAFF') {
        where.OR = [
          { requestScope: 'NATIONWIDE' },
          ...(effectiveFacilityId
            ? [
                {
                  requestScope: 'LOCAL',
                  facilityId: effectiveFacilityId,
                  ...(actorFacilityCity ? { normalizedCity: actorFacilityCity } : {}),
                },
              ]
            : []),
          { requesterId: actor.id },
        ];
      } else if (effectiveFacilityId) {
        where.facilityId = effectiveFacilityId;
      }

      if (filters.status) where.status = filters.status;
      if (filters.requestType) where.requestType = filters.requestType;
      if (filters.urgency) where.urgency = filters.urgency;
      if (filters.search && filters.search.trim()) {
        const q = filters.search.trim();
        where.AND = [
          {
            OR: [
              { requestNumber: { contains: q, mode: 'insensitive' } },
              { requesterCity: { contains: q, mode: 'insensitive' } },
              { facility: { name: { contains: q, mode: 'insensitive' } } },
              { items: { some: { bloodComponent: { name: { contains: q, mode: 'insensitive' } } } } },
              { items: { some: { medicine: { name: { contains: q, mode: 'insensitive' } } } } },
            ],
          },
        ];
      }

      const orderBy =
        sortBy === 'urgency'
          ? { urgency: sortOrder }
          : sortBy === 'status'
          ? { status: sortOrder }
          : { createdAt: sortOrder };

      const [rows, total] = await Promise.all([
        prisma.request.findMany({
          where,
          include: {
            facility: { select: { name: true, city: true } },
            requester: { select: { fullName: true, email: true } },
            items: {
              include: {
                bloodComponent: true,
                medicine: true,
              },
            },
          },
          orderBy,
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.request.count({ where }),
      ]);

      const mapped = rows.map((r) => this.mapPrismaRequest(r));
      const enriched =
        actor.role === 'HOSPITAL' ? await this.enrichHospitalEligibility(mapped, actor) : mapped;

      return {
        data: enriched,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    }

    let items = Array.from(RequestService.requestsStore.values());

    if (actor.role === 'USER') {
      items = items.filter((r) => r.requesterId === actor.id);
    } else if (actor.role === 'FACILITY_STAFF' || actor.role === 'HOSPITAL') {
      if (effectiveRequesterId) {
        items = items.filter((r) => r.requesterId === effectiveRequesterId);
      } else if (actor.role === 'HOSPITAL') {
        // Global request visibility: approved hospitals see all user requests across LifeLink
      } else {
        items = items.filter((r) => {
          if (r.requesterId === actor.id) return true;
          if (r.requestScope === 'NATIONWIDE') return true;
          const reqNormCity = normalizeCity(r.requesterCity) || normalizeCity(r.facilityCity);
          return (
            Boolean(effectiveFacilityId && r.facilityId === effectiveFacilityId) &&
            (!actorFacilityCity || !reqNormCity || reqNormCity === actorFacilityCity)
          );
        });
      }
    } else if (effectiveFacilityId) {
      items = items.filter((r) => r.facilityId === effectiveFacilityId);
    }

    if (filters.status) items = items.filter((r) => r.status === filters.status);
    if (filters.requestType) items = items.filter((r) => r.requestType === filters.requestType);
    if (filters.urgency) items = items.filter((r) => r.urgency === filters.urgency);
    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      items = items.filter((r) => {
        const it = r.items?.[0];
        return (
          r.requestNumber.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q) ||
          (r.requesterCity && r.requesterCity.toLowerCase().includes(q)) ||
          (r.facilityName && r.facilityName.toLowerCase().includes(q)) ||
          (it?.bloodGroup && it.bloodGroup.toLowerCase().includes(q)) ||
          (it?.bloodComponentCode && it.bloodComponentCode.toLowerCase().includes(q)) ||
          (it?.medicineName && it.medicineName.toLowerCase().includes(q))
        );
      });
    }

    items.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'urgency') {
        cmp = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
      } else if (sortBy === 'status') {
        cmp = a.status.localeCompare(b.status);
      } else {
        cmp = a.createdAt.getTime() - b.createdAt.getTime();
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });

    const total = items.length;
    const start = (page - 1) * limit;
    const paged = items.slice(start, start + limit);
    const enriched =
      actor.role === 'HOSPITAL' ? await this.enrichHospitalEligibility(paged, actor) : paged;

    return {
      data: enriched,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  private async enrichHospitalEligibility(
    records: RequestRecord[],
    actor: AuthUser
  ): Promise<RequestRecord[]> {
    const maskForHospital = (r: RequestRecord): RequestRecord => ({
      ...r,
      requesterEmail: undefined,
    });

    if (!actor.facilityId || records.length === 0) {
      return records.map((r) => ({
        ...maskForHospital(r),
        hospitalEligibility: {
          acceptedByThisHospital: false,
          acceptedByOtherHospital: false,
          canApprove: false,
          availableUnitsAtHospital: 0,
          ineligibleReason: !actor.facilityId ? 'Hospital account is not linked to a facility' : null,
        },
      }));
    }

    const [bloodRes, medRes] = await Promise.all([
      this.inventoryService.listBloodInventory({
        facilityId: actor.facilityId,
        availableOnly: true,
        excludeExpired: true,
        limit: 500,
      }),
      this.inventoryService.listMedicineInventory({
        facilityId: actor.facilityId,
        availableOnly: true,
        excludeExpired: true,
        limit: 500,
      }),
    ]);

    const bloodBatches = bloodRes.data;
    const medBatches = medRes.data;

    return records.map((r) => {
      const item = r.items?.[0];
      const needed = Math.max(1, (item?.quantityRequested || 1) - (item?.quantityFulfilled || 0));
      const isAcceptedStatus = ['APPROVED', 'RESERVED', 'PARTIALLY_FULFILLED', 'FULFILLED'].includes(r.status);
      const acceptedByThisHospital = isAcceptedStatus && r.facilityId === actor.facilityId;
      const acceptedByOtherHospital = isAcceptedStatus && r.facilityId !== actor.facilityId;

      let availableUnitsAtHospital = 0;
      let ineligibleReason: string | null = null;
      let canApprove = false;

      if (r.status !== 'PENDING') {
        ineligibleReason = acceptedByOtherHospital
          ? 'Already accepted by another hospital'
          : acceptedByThisHospital
            ? null
            : `Request is ${r.status.toLowerCase()}`;
      } else if (r.requesterId === actor.id) {
        ineligibleReason = 'Cannot approve your own request';
      } else if (!item) {
        ineligibleReason = 'Request has no line items';
      } else if (r.requestType === 'BLOOD') {
        availableUnitsAtHospital = bloodBatches
          .filter((b) => {
            if (b.status !== 'AVAILABLE' || RequestService.isDateExpired(b.expiryDate)) return false;
            if (item.bloodComponentId && b.componentId !== item.bloodComponentId) return false;
            if (!item.bloodGroup) return false;
            return BloodCompatibilityService.isCompatible(
              item.bloodGroup,
              b.bloodGroup,
              item.bloodComponentCode
            ).compatible;
          })
          .reduce((sum, b) => sum + b.availableUnits, 0);

        if (availableUnitsAtHospital >= needed) {
          canApprove = true;
        } else {
          ineligibleReason = `Insufficient compatible blood stock (need ${needed}, have ${availableUnitsAtHospital})`;
        }
      } else {
        availableUnitsAtHospital = medBatches
          .filter(
            (b) =>
              b.status === 'AVAILABLE' &&
              !RequestService.isDateExpired(b.expiryDate) &&
              b.medicineId === item.medicineId
          )
          .reduce((sum, b) => sum + b.availableUnits, 0);

        if (availableUnitsAtHospital >= needed) {
          canApprove = true;
        } else {
          ineligibleReason = `Insufficient valid stock (need ${needed}, have ${availableUnitsAtHospital})`;
        }
      }

      return {
        ...maskForHospital(r),
        hospitalEligibility: {
          acceptedByThisHospital,
          acceptedByOtherHospital,
          canApprove,
          availableUnitsAtHospital,
          ineligibleReason,
        },
      };
    });
  }

  public async listFacilityRequests(
    facilityId: string,
    filters: RequestFilterOptions,
    actor: AuthUser
  ): Promise<PaginatedResult<RequestRecord>> {
    await this.facilityService.getFacilityById(facilityId);
    await this.verifyFacilityStaffAccess(facilityId, actor);
    return this.listRequests({ ...filters, facilityId, scope: 'facility' }, actor);
  }

  public async getRequestById(id: string, actor: AuthUser): Promise<RequestRecord> {
    if (RequestService.isPostgres()) {
      const prisma = getPrismaClient();
      const raw = await prisma.request.findUnique({
        where: { id },
        include: {
          facility: { select: { name: true, city: true } },
          requester: { select: { fullName: true, email: true } },
          items: {
            include: {
              bloodComponent: true,
              medicine: true,
              reservations: {
                orderBy: { createdAt: 'desc' },
              },
            },
          },
          statusHistory: {
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!raw) {
        throw new NotFoundError(`Request '${id}' was not found`);
      }

      const mapped = this.mapPrismaRequest(raw);
      await this.verifyReadAccess(mapped, actor);

      const auditLogs = await prisma.auditLog.findMany({
        where: { entityType: 'REQUEST_FULFILMENT', entityId: id },
        orderBy: { createdAt: 'desc' },
      });

      const transactions: RequestTransactionRecord[] = auditLogs.map((log) => {
        const d = (log.details || {}) as Record<string, unknown>;
        return {
          id: log.id,
          requestId: id,
          requestItemId: String(d.requestItemId || ''),
          facilityId: String(d.facilityId || raw.facilityId),
          inventoryType: (d.inventoryType as 'BLOOD' | 'MEDICINE') || raw.requestType,
          batchId: String(d.batchId || ''),
          batchNumber: d.batchNumber ? String(d.batchNumber) : null,
          quantityFulfilled: Number(d.quantityFulfilled || 0),
          status: 'CONFIRMED',
          actorId: log.actorId,
          idempotencyKey: d.idempotencyKey ? String(d.idempotencyKey) : null,
          notes: d.notes ? String(d.notes) : null,
          createdAt: log.createdAt,
        };
      });

      return {
        ...mapped,
        transactions,
      };
    }

    const record = RequestService.requestsStore.get(id);
    if (!record) {
      throw new NotFoundError(`Request '${id}' was not found`);
    }

    await this.verifyReadAccess(record, actor);

    return {
      ...record,
      statusHistory: [...(RequestService.statusHistoryStore.get(id) || [])],
      transactions: [...(RequestService.transactionsStore.get(id) || [])],
    };
  }

  public async approveRequest(
    id: string,
    notes: string | undefined,
    actor: AuthUser
  ): Promise<RequestRecord> {
    const existing = await this.getRequestById(id, actor);

    if (actor.role === 'HOSPITAL' && existing.status !== 'PENDING') {
      throw new ConflictError(
        `Cannot approve request in '${existing.status}' status. It has already been processed or accepted by another hospital.`
      );
    }

    await this.verifyFacilityStaffAccess(existing.facilityId, actor, existing);

    if (existing.requesterId === actor.id) {
      throw new ForbiddenError('Users cannot approve their own requests');
    }

    if (existing.status !== 'PENDING') {
      const msg = `Cannot approve request in '${existing.status}' status. Only PENDING requests can be approved.`;
      if (actor.role === 'HOSPITAL') {
        throw new ConflictError(msg);
      }
      throw new BadRequestError(msg);
    }

    if (actor.role === 'HOSPITAL') {
      return this.approveAndReserveByHospital(existing, notes, actor);
    }

    return this.transitionStatus(existing, 'APPROVED', notes || 'Request approved by facility', 'APPROVE_REQUEST', actor);
  }

  private async approveAndReserveByHospital(
    existing: RequestRecord,
    notes: string | undefined,
    actor: AuthUser
  ): Promise<RequestRecord> {
    if (!actor.facilityId) {
      throw new ForbiddenError('Hospital account is not linked to a facility');
    }
    const hospitalFacilityId = actor.facilityId;
    const item = existing.items[0];
    if (!item) {
      throw new BadRequestError('Request has no line items to approve');
    }
    const needed = Math.max(1, item.quantityRequested - item.quantityFulfilled);
    const holdUntil = new Date(Date.now() + 24 * 60 * 60 * 1000);

    if (RequestService.isPostgres()) {
      const prisma = getPrismaClient();
      const updated = await prisma.$transaction(
        async (tx) => {
          const reqRows = await tx.$queryRaw<Array<{ status: string; facilityId: string }>>`
            SELECT status, facility_id as "facilityId" FROM requests WHERE id = ${existing.id} FOR UPDATE
          `;
          const locked = reqRows[0];
          if (!locked) {
            throw new NotFoundError(`Request '${existing.id}' was not found`);
          }
          if (locked.status !== 'PENDING') {
            throw new ConflictError(
              `Request has already been accepted or processed (current status: '${locked.status}')`
            );
          }

          if (existing.requestType === 'BLOOD') {
            const rawBatches = await tx.$queryRaw<Array<{
              id: string;
              bloodGroup: string;
              totalUnits: number;
              reservedUnits: number;
              expiryDate: Date;
              status: string;
            }>>`
              SELECT id, blood_group as "bloodGroup", total_units as "totalUnits",
                     reserved_units as "reservedUnits", expiry_date as "expiryDate", status
              FROM blood_inventory
              WHERE facility_id = ${hospitalFacilityId}
                AND component_id = ${item.bloodComponentId}
                AND status = 'AVAILABLE'
              FOR UPDATE
            `;

            const eligible = rawBatches
              .map((b) => {
                const bg = prismaToBloodGroup[b.bloodGroup] || (b.bloodGroup as BloodGroup);
                const compat = BloodCompatibilityService.isCompatible(
                  item.bloodGroup!,
                  bg,
                  item.bloodComponentCode
                );
                const expStr = b.expiryDate.toISOString().slice(0, 10);
                return {
                  ...b,
                  available: b.totalUnits - b.reservedUnits,
                  isExactMatch: compat.isExactMatch,
                  compatible: compat.compatible,
                  expired: RequestService.isDateExpired(expStr),
                };
              })
              .filter((b) => b.compatible && !b.expired && b.available > 0)
              .sort((a, b) => {
                if (a.isExactMatch !== b.isExactMatch) return a.isExactMatch ? -1 : 1;
                return a.expiryDate.getTime() - b.expiryDate.getTime();
              });

            const totalAvailable = eligible.reduce((s, b) => s + b.available, 0);
            if (totalAvailable < needed) {
              throw new ConflictError(
                `Insufficient available compatible blood stock at your hospital. Required: ${needed}, Available: ${totalAvailable}`
              );
            }

            let remaining = needed;
            for (const batch of eligible) {
              if (remaining <= 0) break;
              const take = Math.min(batch.available, remaining);
              await tx.bloodInventory.update({
                where: { id: batch.id },
                data: { reservedUnits: { increment: take }, updatedAt: new Date() },
              });
              await tx.inventoryReservation.create({
                data: {
                  requestItemId: item.id,
                  bloodInventoryId: batch.id,
                  reservedQuantity: take,
                  status: 'ACTIVE',
                  expiresAt: holdUntil,
                },
              });
              remaining -= take;
            }
          } else {
            const rawBatches = await tx.$queryRaw<Array<{
              id: string;
              totalUnits: number;
              reservedUnits: number;
              expiryDate: Date;
              status: string;
            }>>`
              SELECT id, total_units as "totalUnits", reserved_units as "reservedUnits",
                     expiry_date as "expiryDate", status
              FROM medicine_inventory
              WHERE facility_id = ${hospitalFacilityId}
                AND medicine_id = ${item.medicineId}
                AND status = 'AVAILABLE'
              FOR UPDATE
            `;

            const eligible = rawBatches
              .map((b) => ({
                ...b,
                available: b.totalUnits - b.reservedUnits,
                expired: RequestService.isDateExpired(b.expiryDate.toISOString().slice(0, 10)),
              }))
              .filter((b) => !b.expired && b.available > 0)
              .sort((a, b) => a.expiryDate.getTime() - b.expiryDate.getTime());

            const totalAvailable = eligible.reduce((s, b) => s + b.available, 0);
            if (totalAvailable < needed) {
              throw new ConflictError(
                `Insufficient available medicine stock at your hospital. Required: ${needed}, Available: ${totalAvailable}`
              );
            }

            let remaining = needed;
            for (const batch of eligible) {
              if (remaining <= 0) break;
              const take = Math.min(batch.available, remaining);
              await tx.medicineInventory.update({
                where: { id: batch.id },
                data: { reservedUnits: { increment: take }, updatedAt: new Date() },
              });
              await tx.inventoryReservation.create({
                data: {
                  requestItemId: item.id,
                  medicineInventoryId: batch.id,
                  reservedQuantity: take,
                  status: 'ACTIVE',
                  expiresAt: holdUntil,
                },
              });
              remaining -= take;
            }
          }

          await tx.requestItem.update({
            where: { id: item.id },
            data: { quantityReserved: { increment: needed } },
          });

          const req = await tx.request.update({
            where: { id: existing.id },
            data: {
              facilityId: hospitalFacilityId,
              status: 'APPROVED',
              updatedAt: new Date(),
              statusHistory: {
                create: {
                  fromStatus: 'PENDING',
                  toStatus: 'APPROVED',
                  changedByUserId: actor.id,
                  notes: notes || `Accepted & ${needed} unit(s) reserved by ${actor.hospitalName || 'hospital'}`,
                },
              },
            },
            include: {
              facility: { select: { name: true, city: true } },
              requester: { select: { fullName: true, email: true } },
              items: { include: { bloodComponent: true, medicine: true } },
              statusHistory: { orderBy: { createdAt: 'asc' } },
            },
          });

          await tx.auditLog.create({
            data: {
              entityType: 'REQUEST',
              entityId: existing.id,
              actorId: actor.id,
              action: 'APPROVE_AND_RESERVE_REQUEST',
              details: {
                fromStatus: 'PENDING',
                toStatus: 'APPROVED',
                acceptingFacilityId: hospitalFacilityId,
                quantityReserved: needed,
                notes: notes || null,
              },
            },
          });

          return req;
        },
        { maxWait: 10000, timeout: 15000 }
      );

      return this.mapPrismaRequest(updated);
    }

    // In-memory atomic execution
    const storeRecord = RequestService.requestsStore.get(existing.id);
    if (!storeRecord) {
      throw new NotFoundError(`Request '${existing.id}' was not found`);
    }
    if (storeRecord.status !== 'PENDING') {
      throw new ConflictError(
        `Request has already been accepted or processed (current status: '${storeRecord.status}')`
      );
    }

    const hospitalFacility = await this.facilityService.getFacilityById(hospitalFacilityId);

    if (storeRecord.requestType === 'BLOOD') {
      const eligible = Array.from(InventoryService.bloodInventoryStore.values())
        .filter((b) => {
          if (b.facilityId !== hospitalFacilityId) return false;
          if (item.bloodComponentId && b.componentId !== item.bloodComponentId) return false;
          if (b.status !== 'AVAILABLE') return false;
          if (RequestService.isDateExpired(b.expiryDate)) return false;
          if (b.totalUnits - b.reservedUnits <= 0) return false;
          return BloodCompatibilityService.isCompatible(
            item.bloodGroup!,
            b.bloodGroup,
            item.bloodComponentCode
          ).compatible;
        })
        .sort((a, b) => {
          const aExact = BloodCompatibilityService.isCompatible(item.bloodGroup!, a.bloodGroup, item.bloodComponentCode).isExactMatch;
          const bExact = BloodCompatibilityService.isCompatible(item.bloodGroup!, b.bloodGroup, item.bloodComponentCode).isExactMatch;
          if (aExact !== bExact) return aExact ? -1 : 1;
          return a.expiryDate.localeCompare(b.expiryDate);
        });

      const totalAvailable = eligible.reduce((s, b) => s + (b.totalUnits - b.reservedUnits), 0);
      if (totalAvailable < needed) {
        throw new ConflictError(
          `Insufficient available compatible blood stock at your hospital. Required: ${needed}, Available: ${totalAvailable}`
        );
      }

      let remaining = needed;
      for (const batch of eligible) {
        if (remaining <= 0) break;
        const avail = batch.totalUnits - batch.reservedUnits;
        const take = Math.min(avail, remaining);
        await this.inventoryService.reserveBloodStock(batch.id, take, item.id, 1440, actor);
        remaining -= take;
      }
    } else {
      const eligible = Array.from(InventoryService.medicineInventoryStore.values())
        .filter((b) => {
          if (b.facilityId !== hospitalFacilityId) return false;
          if (b.medicineId !== item.medicineId) return false;
          if (b.status !== 'AVAILABLE') return false;
          if (RequestService.isDateExpired(b.expiryDate)) return false;
          return b.totalUnits - b.reservedUnits > 0;
        })
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

      const totalAvailable = eligible.reduce((s, b) => s + (b.totalUnits - b.reservedUnits), 0);
      if (totalAvailable < needed) {
        throw new ConflictError(
          `Insufficient available medicine stock at your hospital. Required: ${needed}, Available: ${totalAvailable}`
        );
      }

      let remaining = needed;
      for (const batch of eligible) {
        if (remaining <= 0) break;
        const avail = batch.totalUnits - batch.reservedUnits;
        const take = Math.min(avail, remaining);
        await this.inventoryService.reserveMedicineStock(batch.id, take, item.id, 1440, actor);
        remaining -= take;
      }
    }

    const now = new Date();
    storeRecord.facilityId = hospitalFacilityId;
    storeRecord.facilityName = hospitalFacility.name;
    storeRecord.facilityCity = hospitalFacility.city;
    storeRecord.status = 'APPROVED';
    storeRecord.updatedAt = now;
    storeRecord.items[0].quantityReserved = needed;
    RequestService.requestsStore.set(existing.id, storeRecord);

    const historyEntry: RequestStatusHistoryRecord = {
      id: randomUUID(),
      requestId: existing.id,
      fromStatus: 'PENDING',
      toStatus: 'APPROVED',
      changedByUserId: actor.id,
      notes: notes || `Accepted & ${needed} unit(s) reserved by ${hospitalFacility.name}`,
      createdAt: now,
    };
    const history = RequestService.statusHistoryStore.get(existing.id) || [];
    history.push(historyEntry);
    RequestService.statusHistoryStore.set(existing.id, history);

    return {
      ...storeRecord,
      statusHistory: [...history],
      transactions: [...(RequestService.transactionsStore.get(existing.id) || [])],
    };
  }

  public async rejectRequest(
    id: string,
    notes: string | undefined,
    actor: AuthUser
  ): Promise<RequestRecord> {
    const existing = await this.getRequestById(id, actor);
    await this.verifyFacilityStaffAccess(existing.facilityId, actor, existing);

    if (existing.status !== 'PENDING') {
      const msg = `Cannot reject request in '${existing.status}' status. Only PENDING requests can be rejected.`;
      if (actor.role === 'HOSPITAL') {
        throw new ConflictError(msg);
      }
      throw new BadRequestError(msg);
    }

    // Rejection by a single HOSPITAL does NOT globally reject the request; other hospitals can still accept it
    if (actor.role === 'HOSPITAL') {
      const declineNote = `Declined by ${actor.hospitalName || 'hospital'}: ${notes || 'Unable to fulfil'}`;
      if (RequestService.isPostgres()) {
        const prisma = getPrismaClient();
        await prisma.requestStatusHistory.create({
          data: {
            requestId: existing.id,
            fromStatus: 'PENDING',
            toStatus: 'PENDING',
            changedByUserId: actor.id,
            notes: declineNote,
          },
        });
        await prisma.auditLog.create({
          data: {
            entityType: 'REQUEST',
            entityId: existing.id,
            actorId: actor.id,
            action: 'DECLINE_REQUEST_HOSPITAL',
            details: { facilityId: actor.facilityId, notes: notes || null },
          },
        });
        return this.getRequestById(existing.id, actor);
      }

      const history = RequestService.statusHistoryStore.get(existing.id) || [];
      history.push({
        id: randomUUID(),
        requestId: existing.id,
        fromStatus: 'PENDING',
        toStatus: 'PENDING',
        changedByUserId: actor.id,
        notes: declineNote,
        createdAt: new Date(),
      });
      RequestService.statusHistoryStore.set(existing.id, history);
      return this.getRequestById(existing.id, actor);
    }

    return this.transitionStatus(existing, 'REJECTED', notes || 'Request rejected by facility', 'REJECT_REQUEST', actor);
  }

  public async cancelRequest(
    id: string,
    notes: string | undefined,
    actor: AuthUser
  ): Promise<RequestRecord> {
    const existing = await this.getRequestById(id, actor);

    if (existing.requesterId !== actor.id) {
      await this.verifyFacilityStaffAccess(existing.facilityId, actor, existing);
    }

    if (!['PENDING', 'APPROVED', 'RESERVED'].includes(existing.status)) {
      throw new BadRequestError(
        `Cannot cancel request in '${existing.status}' status`
      );
    }

    // Release any ACTIVE inventory reservations before transitioning to CANCELLED
    if (RequestService.isPostgres()) {
      const prisma = getPrismaClient();
      const itemIds = existing.items.map((i) => i.id);
      if (itemIds.length > 0) {
        const activeRes = await prisma.inventoryReservation.findMany({
          where: { requestItemId: { in: itemIds }, status: 'ACTIVE' },
        });
        for (const r of activeRes) {
          if (r.bloodInventoryId) {
            await this.inventoryService.releaseBloodStock(
              r.bloodInventoryId,
              r.reservedQuantity,
              r.requestItemId,
              actor
            );
          } else if (r.medicineInventoryId) {
            await this.inventoryService.releaseMedicineStock(
              r.medicineInventoryId,
              r.reservedQuantity,
              r.requestItemId,
              actor
            );
          }
        }
      }
    } else {
      const itemIds = new Set(existing.items.map((i) => i.id));
      for (const r of Array.from(InventoryService.reservationsStore.values())) {
        if (itemIds.has(r.requestItemId) && r.status === 'ACTIVE') {
          if (r.inventoryType === 'BLOOD') {
            await this.inventoryService.releaseBloodStock(
              r.batchId,
              r.reservedQuantity,
              r.requestItemId,
              actor
            );
          } else if (r.inventoryType === 'MEDICINE') {
            await this.inventoryService.releaseMedicineStock(
              r.batchId,
              r.reservedQuantity,
              r.requestItemId,
              actor
            );
          }
        }
      }
      if (existing.items[0]) {
        const storeRec = RequestService.requestsStore.get(existing.id);
        if (storeRec?.items[0]) storeRec.items[0].quantityReserved = 0;
      }
    }

    return this.transitionStatus(existing, 'CANCELLED', notes || 'Request cancelled', 'CANCEL_REQUEST', actor);
  }

  private async transitionStatus(
    existing: RequestRecord,
    toStatus: RequestStatus,
    notes: string,
    action: string,
    actor: AuthUser
  ): Promise<RequestRecord> {
    if (RequestService.isPostgres()) {
      const prisma = getPrismaClient();
      const updated = await prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<Array<{ status: string }>>`
          SELECT status FROM requests WHERE id = ${existing.id} FOR UPDATE
        `;
        const locked = rows[0];
        if (!locked) {
          throw new NotFoundError(`Request '${existing.id}' was not found`);
        }
        if (locked.status !== existing.status) {
          throw new ConflictError(`Request status changed concurrently to '${locked.status}'`);
        }

        const req = await tx.request.update({
          where: { id: existing.id },
          data: {
            status: toStatus,
            updatedAt: new Date(),
            statusHistory: {
              create: {
                fromStatus: existing.status,
                toStatus,
                changedByUserId: actor.id,
                notes,
              },
            },
          },
          include: {
            facility: { select: { name: true, city: true } },
            requester: { select: { fullName: true, email: true } },
            items: { include: { bloodComponent: true, medicine: true } },
            statusHistory: { orderBy: { createdAt: 'asc' } },
          },
        });

        await tx.auditLog.create({
          data: {
            entityType: 'REQUEST',
            entityId: existing.id,
            actorId: actor.id,
            action,
            details: { fromStatus: existing.status, toStatus, notes },
          },
        });

        return req;
      });

      return this.mapPrismaRequest(updated);
    }

    const storeRecord = RequestService.requestsStore.get(existing.id);
    if (!storeRecord) {
      throw new NotFoundError(`Request '${existing.id}' was not found`);
    }

    const now = new Date();
    const fromStatus = storeRecord.status;
    storeRecord.status = toStatus;
    storeRecord.updatedAt = now;
    RequestService.requestsStore.set(existing.id, storeRecord);

    const historyEntry: RequestStatusHistoryRecord = {
      id: randomUUID(),
      requestId: existing.id,
      fromStatus,
      toStatus,
      changedByUserId: actor.id,
      notes,
      createdAt: now,
    };
    const history = RequestService.statusHistoryStore.get(existing.id) || [];
    history.push(historyEntry);
    RequestService.statusHistoryStore.set(existing.id, history);

    return {
      ...storeRecord,
      statusHistory: [...history],
      transactions: [...(RequestService.transactionsStore.get(existing.id) || [])],
    };
  }

  public async fulfilRequest(
    id: string,
    input: FulfilRequestInput,
    actor: AuthUser
  ): Promise<RequestRecord> {
    const existing = await this.getRequestById(id, actor);
    await this.verifyFacilityStaffAccess(existing.facilityId, actor, existing);

    if (existing.status === 'FULFILLED') {
      throw new ConflictError('Request is already fulfilled');
    }
    if (!['APPROVED', 'RESERVED', 'PARTIALLY_FULFILLED'].includes(existing.status)) {
      throw new BadRequestError(
        `Cannot fulfil request in '${existing.status}' status. Request must be approved first.`
      );
    }

    const item = existing.items[0];
    if (!item) {
      throw new BadRequestError('Request has no line items to fulfil');
    }

    const remainingNeeded = item.quantityRequested - item.quantityFulfilled;
    if (remainingNeeded <= 0) {
      throw new ConflictError('Request quantity is already completely fulfilled');
    }
    if (input.quantity > remainingNeeded) {
      throw new BadRequestError(
        `Fulfilment quantity (${input.quantity}) exceeds remaining requested quantity (${remainingNeeded})`
      );
    }

    if (RequestService.isPostgres()) {
      const prisma = getPrismaClient();
      const updated = await prisma.$transaction(async (tx) => {
        // Lock request row
        const reqRows = await tx.$queryRaw<Array<{ status: string }>>`
          SELECT status FROM requests WHERE id = ${id} FOR UPDATE
        `;
        const lockedReq = reqRows[0];
        if (!lockedReq) {
          throw new NotFoundError(`Request '${id}' was not found`);
        }
        if (lockedReq.status === 'FULFILLED') {
          throw new ConflictError('Request is already fulfilled');
        }
        if (!['APPROVED', 'RESERVED', 'PARTIALLY_FULFILLED'].includes(lockedReq.status)) {
          throw new BadRequestError(
            `Cannot fulfil request in '${lockedReq.status}' status`
          );
        }

        // Prevent duplicate transaction if idempotencyKey was already used
        if (input.idempotencyKey) {
          const existingLogs = await tx.auditLog.findMany({
            where: { entityType: 'REQUEST_FULFILMENT', entityId: id },
          });
          const duplicate = existingLogs.some((log) => {
            const d = (log.details || {}) as Record<string, unknown>;
            return d.idempotencyKey === input.idempotencyKey;
          });
          if (duplicate) {
            throw new ConflictError('Duplicate fulfilment transaction prevented');
          }
        }

        const itemRows = await tx.$queryRaw<Array<{
          id: string;
          quantityRequested: number;
          quantityFulfilled: number;
        }>>`
          SELECT id, quantity_requested as "quantityRequested", quantity_fulfilled as "quantityFulfilled"
          FROM request_items WHERE id = ${item.id} FOR UPDATE
        `;
        const lockedItem = itemRows[0];
        const currentRemaining = lockedItem.quantityRequested - lockedItem.quantityFulfilled;
        if (input.quantity > currentRemaining) {
          throw new ConflictError(
            `Concurrent update: only ${currentRemaining} unit(s) remain to fulfil`
          );
        }

        let batchNumber = '';

        if (existing.requestType === 'BLOOD') {
          const batchRows = await tx.$queryRaw<Array<{
            id: string;
            facilityId: string;
            componentId: string;
            bloodGroup: string;
            batchNumber: string;
            totalUnits: number;
            reservedUnits: number;
            expiryDate: Date;
            status: string;
          }>>`
            SELECT id, facility_id as "facilityId", component_id as "componentId", blood_group as "bloodGroup",
                   batch_number as "batchNumber", total_units as "totalUnits", reserved_units as "reservedUnits",
                   expiry_date as "expiryDate", status
            FROM blood_inventory WHERE id = ${input.batchId} FOR UPDATE
          `;
          const batch = batchRows[0];
          if (!batch) {
            throw new NotFoundError(`Blood batch '${input.batchId}' was not found`);
          }
          if (batch.facilityId !== existing.facilityId) {
            throw new BadRequestError('Selected blood batch does not belong to the target facility');
          }
          if (batch.componentId !== item.bloodComponentId) {
            throw new BadRequestError('Selected blood batch component does not match the requested component');
          }
          const batchGroup = prismaToBloodGroup[batch.bloodGroup] || (batch.bloodGroup as BloodGroup);
          const compat = BloodCompatibilityService.isCompatible(
            item.bloodGroup!,
            batchGroup,
            item.bloodComponentCode
          );
          if (!compat.compatible) {
            throw new BadRequestError(
              `Blood group '${batchGroup}' is not compatible with requested '${item.bloodGroup}'`
            );
          }
          const expiryStr = batch.expiryDate.toISOString().slice(0, 10);
          if (RequestService.isDateExpired(expiryStr)) {
            throw new BadRequestError('Cannot fulfil request from an expired blood batch');
          }
          if (batch.status !== 'AVAILABLE') {
            throw new BadRequestError(`Cannot fulfil from blood batch in status '${batch.status}'`);
          }
          const activeRes = await tx.inventoryReservation.findMany({
            where: {
              requestItemId: item.id,
              bloodInventoryId: batch.id,
              status: 'ACTIVE',
            },
            orderBy: { createdAt: 'asc' },
          });
          const reservedForThisItem = activeRes.reduce((sum, r) => sum + r.reservedQuantity, 0);
          const available = (batch.totalUnits - batch.reservedUnits) + reservedForThisItem;
          if (available < input.quantity) {
            throw new ConflictError(
              `Insufficient available stock in batch '${batch.batchNumber}'. Available: ${available}, Requested: ${input.quantity}`
            );
          }

          const consumeReserved = Math.min(input.quantity, reservedForThisItem);
          batchNumber = batch.batchNumber;
          await tx.bloodInventory.update({
            where: { id: batch.id },
            data: {
              totalUnits: { decrement: input.quantity },
              ...(consumeReserved > 0 ? { reservedUnits: { decrement: consumeReserved } } : {}),
              updatedAt: new Date(),
            },
          });

          let remToConfirm = consumeReserved;
          for (const res of activeRes) {
            if (remToConfirm <= 0) break;
            if (res.reservedQuantity <= remToConfirm) {
              await tx.inventoryReservation.update({
                where: { id: res.id },
                data: { status: 'CONFIRMED', releasedAt: new Date() },
              });
              remToConfirm -= res.reservedQuantity;
            } else {
              await tx.inventoryReservation.update({
                where: { id: res.id },
                data: { reservedQuantity: { decrement: remToConfirm } },
              });
              await tx.inventoryReservation.create({
                data: {
                  requestItemId: item.id,
                  bloodInventoryId: batch.id,
                  reservedQuantity: remToConfirm,
                  status: 'CONFIRMED',
                  releasedAt: new Date(),
                },
              });
              remToConfirm = 0;
            }
          }

          const unreservedFulfilled = input.quantity - consumeReserved;
          if (unreservedFulfilled > 0) {
            await tx.inventoryReservation.create({
              data: {
                requestItemId: item.id,
                bloodInventoryId: batch.id,
                reservedQuantity: unreservedFulfilled,
                status: 'CONFIRMED',
                releasedAt: new Date(),
              },
            });
          }

          if (consumeReserved > 0) {
            await tx.requestItem.update({
              where: { id: item.id },
              data: { quantityReserved: { decrement: consumeReserved } },
            });
          }
        } else {
          const batchRows = await tx.$queryRaw<Array<{
            id: string;
            facilityId: string;
            medicineId: string;
            batchNumber: string;
            totalUnits: number;
            reservedUnits: number;
            expiryDate: Date;
            status: string;
          }>>`
            SELECT id, facility_id as "facilityId", medicine_id as "medicineId",
                   batch_number as "batchNumber", total_units as "totalUnits", reserved_units as "reservedUnits",
                   expiry_date as "expiryDate", status
            FROM medicine_inventory WHERE id = ${input.batchId} FOR UPDATE
          `;
          const batch = batchRows[0];
          if (!batch) {
            throw new NotFoundError(`Medicine batch '${input.batchId}' was not found`);
          }
          if (batch.facilityId !== existing.facilityId) {
            throw new BadRequestError('Selected medicine batch does not belong to the target facility');
          }
          if (batch.medicineId !== item.medicineId) {
            throw new BadRequestError('Selected medicine batch does not match the requested medicine');
          }
          const expiryStr = batch.expiryDate.toISOString().slice(0, 10);
          if (RequestService.isDateExpired(expiryStr)) {
            throw new BadRequestError('Cannot fulfil request from an expired medicine batch');
          }
          if (batch.status !== 'AVAILABLE') {
            throw new BadRequestError(`Cannot fulfil from medicine batch in status '${batch.status}'`);
          }
          const activeRes = await tx.inventoryReservation.findMany({
            where: {
              requestItemId: item.id,
              medicineInventoryId: batch.id,
              status: 'ACTIVE',
            },
            orderBy: { createdAt: 'asc' },
          });
          const reservedForThisItem = activeRes.reduce((sum, r) => sum + r.reservedQuantity, 0);
          const available = (batch.totalUnits - batch.reservedUnits) + reservedForThisItem;
          if (available < input.quantity) {
            throw new ConflictError(
              `Insufficient available stock in batch '${batch.batchNumber}'. Available: ${available}, Requested: ${input.quantity}`
            );
          }

          const consumeReserved = Math.min(input.quantity, reservedForThisItem);
          batchNumber = batch.batchNumber;
          await tx.medicineInventory.update({
            where: { id: batch.id },
            data: {
              totalUnits: { decrement: input.quantity },
              ...(consumeReserved > 0 ? { reservedUnits: { decrement: consumeReserved } } : {}),
              updatedAt: new Date(),
            },
          });

          let remToConfirm = consumeReserved;
          for (const res of activeRes) {
            if (remToConfirm <= 0) break;
            if (res.reservedQuantity <= remToConfirm) {
              await tx.inventoryReservation.update({
                where: { id: res.id },
                data: { status: 'CONFIRMED', releasedAt: new Date() },
              });
              remToConfirm -= res.reservedQuantity;
            } else {
              await tx.inventoryReservation.update({
                where: { id: res.id },
                data: { reservedQuantity: { decrement: remToConfirm } },
              });
              await tx.inventoryReservation.create({
                data: {
                  requestItemId: item.id,
                  medicineInventoryId: batch.id,
                  reservedQuantity: remToConfirm,
                  status: 'CONFIRMED',
                  releasedAt: new Date(),
                },
              });
              remToConfirm = 0;
            }
          }

          const unreservedFulfilled = input.quantity - consumeReserved;
          if (unreservedFulfilled > 0) {
            await tx.inventoryReservation.create({
              data: {
                requestItemId: item.id,
                medicineInventoryId: batch.id,
                reservedQuantity: unreservedFulfilled,
                status: 'CONFIRMED',
                releasedAt: new Date(),
              },
            });
          }

          if (consumeReserved > 0) {
            await tx.requestItem.update({
              where: { id: item.id },
              data: { quantityReserved: { decrement: consumeReserved } },
            });
          }
        }

        const newFulfilled = lockedItem.quantityFulfilled + input.quantity;
        const nextStatus: RequestStatus =
          newFulfilled >= lockedItem.quantityRequested ? 'FULFILLED' : 'PARTIALLY_FULFILLED';

        await tx.requestItem.update({
          where: { id: item.id },
          data: { quantityFulfilled: newFulfilled },
        });

        const req = await tx.request.update({
          where: { id },
          data: {
            status: nextStatus,
            updatedAt: new Date(),
            statusHistory: {
              create: {
                fromStatus: lockedReq.status,
                toStatus: nextStatus,
                changedByUserId: actor.id,
                notes: input.notes || `Fulfilled ${input.quantity} unit(s) from batch ${batchNumber}`,
              },
            },
          },
          include: {
            facility: { select: { name: true, city: true } },
            requester: { select: { fullName: true, email: true } },
            items: { include: { bloodComponent: true, medicine: true } },
            statusHistory: { orderBy: { createdAt: 'asc' } },
          },
        });

        await tx.auditLog.create({
          data: {
            entityType: 'REQUEST_FULFILMENT',
            entityId: id,
            actorId: actor.id,
            action: 'FULFIL_REQUEST',
            details: {
              requestId: id,
              requestNumber: existing.requestNumber,
              requestItemId: item.id,
              facilityId: existing.facilityId,
              inventoryType: existing.requestType,
              batchId: input.batchId,
              batchNumber,
              quantityFulfilled: input.quantity,
              idempotencyKey: input.idempotencyKey ?? null,
              notes: input.notes ?? null,
            },
          },
        });

        return req;
      });

      return this.getRequestById(updated.id, actor);
    }

    // In-memory atomic execution (synchronous between checks and mutations)
    if (input.idempotencyKey) {
      const key = `${id}:${input.idempotencyKey}`;
      if (RequestService.idempotencyKeysStore.has(key)) {
        throw new ConflictError('Duplicate fulfilment transaction prevented');
      }
    }

    const storeRecord = RequestService.requestsStore.get(id);
    if (!storeRecord) {
      throw new NotFoundError(`Request '${id}' was not found`);
    }
    if (storeRecord.status === 'FULFILLED') {
      throw new ConflictError('Request is already fulfilled');
    }
    if (!['APPROVED', 'RESERVED', 'PARTIALLY_FULFILLED'].includes(storeRecord.status)) {
      throw new BadRequestError(`Cannot fulfil request in '${storeRecord.status}' status`);
    }

    const storeItem = storeRecord.items[0];
    const currentRemaining = storeItem.quantityRequested - storeItem.quantityFulfilled;
    if (input.quantity > currentRemaining) {
      throw new ConflictError(
        `Fulfilment quantity (${input.quantity}) exceeds remaining requested quantity (${currentRemaining})`
      );
    }

    let batchNumber = '';

    if (storeRecord.requestType === 'BLOOD') {
      const batch = await this.inventoryService.getBloodBatchById(input.batchId);
      if (batch.facilityId !== storeRecord.facilityId) {
        throw new BadRequestError('Selected blood batch does not belong to the target facility');
      }
      if (batch.componentId !== storeItem.bloodComponentId) {
        throw new BadRequestError('Selected blood batch component does not match the requested component');
      }
      const compat = BloodCompatibilityService.isCompatible(
        storeItem.bloodGroup!,
        batch.bloodGroup,
        storeItem.bloodComponentCode
      );
      if (!compat.compatible) {
        throw new BadRequestError(
          `Blood group '${batch.bloodGroup}' is not compatible with requested '${storeItem.bloodGroup}'`
        );
      }
      if (RequestService.isDateExpired(batch.expiryDate)) {
        throw new BadRequestError('Cannot fulfil request from an expired blood batch');
      }
      if (batch.status !== 'AVAILABLE') {
        throw new BadRequestError(`Cannot fulfil from blood batch in status '${batch.status}'`);
      }
      const activeRes = Array.from(InventoryService.reservationsStore.values()).filter(
        (r) =>
          r.requestItemId === storeItem.id &&
          r.inventoryType === 'BLOOD' &&
          r.batchId === batch.id &&
          r.status === 'ACTIVE'
      );
      const reservedForThisItem = activeRes.reduce((sum, r) => sum + r.reservedQuantity, 0);
      const available = batch.availableUnits + reservedForThisItem;
      if (available < input.quantity) {
        throw new ConflictError(
          `Insufficient available stock in batch '${batch.batchNumber}'. Available: ${available}, Requested: ${input.quantity}`
        );
      }
      const consumeReserved = Math.min(input.quantity, reservedForThisItem);
      if (consumeReserved > 0) {
        const memBatch = InventoryService.bloodInventoryStore.get(batch.id);
        if (memBatch) {
          memBatch.reservedUnits = Math.max(0, memBatch.reservedUnits - consumeReserved);
          InventoryService.bloodInventoryStore.set(batch.id, memBatch);
        }
        let remToConfirm = consumeReserved;
        for (const res of activeRes) {
          if (remToConfirm <= 0) break;
          if (res.reservedQuantity <= remToConfirm) {
            res.status = 'CONFIRMED';
            res.releasedAt = new Date();
            InventoryService.reservationsStore.set(res.id, res);
            remToConfirm -= res.reservedQuantity;
          } else {
            res.reservedQuantity -= remToConfirm;
            InventoryService.reservationsStore.set(res.id, res);
            remToConfirm = 0;
          }
        }
        storeItem.quantityReserved = Math.max(0, storeItem.quantityReserved - consumeReserved);
      }
      batchNumber = batch.batchNumber;
      await this.inventoryService.updateBloodStock(
        batch.id,
        { totalUnits: batch.totalUnits - input.quantity },
        actor
      );
    } else {
      const batch = await this.inventoryService.getMedicineBatchById(input.batchId);
      if (batch.facilityId !== storeRecord.facilityId) {
        throw new BadRequestError('Selected medicine batch does not belong to the target facility');
      }
      if (batch.medicineId !== storeItem.medicineId) {
        throw new BadRequestError('Selected medicine batch does not match the requested medicine');
      }
      if (RequestService.isDateExpired(batch.expiryDate)) {
        throw new BadRequestError('Cannot fulfil request from an expired medicine batch');
      }
      if (batch.status !== 'AVAILABLE') {
        throw new BadRequestError(`Cannot fulfil from medicine batch in status '${batch.status}'`);
      }
      const activeRes = Array.from(InventoryService.reservationsStore.values()).filter(
        (r) =>
          r.requestItemId === storeItem.id &&
          r.inventoryType === 'MEDICINE' &&
          r.batchId === batch.id &&
          r.status === 'ACTIVE'
      );
      const reservedForThisItem = activeRes.reduce((sum, r) => sum + r.reservedQuantity, 0);
      const available = batch.availableUnits + reservedForThisItem;
      if (available < input.quantity) {
        throw new ConflictError(
          `Insufficient available stock in batch '${batch.batchNumber}'. Available: ${available}, Requested: ${input.quantity}`
        );
      }
      const consumeReserved = Math.min(input.quantity, reservedForThisItem);
      if (consumeReserved > 0) {
        const memBatch = InventoryService.medicineInventoryStore.get(batch.id);
        if (memBatch) {
          memBatch.reservedUnits = Math.max(0, memBatch.reservedUnits - consumeReserved);
          InventoryService.medicineInventoryStore.set(batch.id, memBatch);
        }
        let remToConfirm = consumeReserved;
        for (const res of activeRes) {
          if (remToConfirm <= 0) break;
          if (res.reservedQuantity <= remToConfirm) {
            res.status = 'CONFIRMED';
            res.releasedAt = new Date();
            InventoryService.reservationsStore.set(res.id, res);
            remToConfirm -= res.reservedQuantity;
          } else {
            res.reservedQuantity -= remToConfirm;
            InventoryService.reservationsStore.set(res.id, res);
            remToConfirm = 0;
          }
        }
        storeItem.quantityReserved = Math.max(0, storeItem.quantityReserved - consumeReserved);
      }
      batchNumber = batch.batchNumber;
      await this.inventoryService.updateMedicineStock(
        batch.id,
        { totalUnits: batch.totalUnits - input.quantity },
        actor
      );
    }

    if (input.idempotencyKey) {
      RequestService.idempotencyKeysStore.add(`${id}:${input.idempotencyKey}`);
    }

    const now = new Date();
    const fromStatus = storeRecord.status;
    storeItem.quantityFulfilled += input.quantity;
    const nextStatus: RequestStatus =
      storeItem.quantityFulfilled >= storeItem.quantityRequested
        ? 'FULFILLED'
        : 'PARTIALLY_FULFILLED';
    storeRecord.status = nextStatus;
    storeRecord.updatedAt = now;
    RequestService.requestsStore.set(id, storeRecord);

    const historyEntry: RequestStatusHistoryRecord = {
      id: randomUUID(),
      requestId: id,
      fromStatus,
      toStatus: nextStatus,
      changedByUserId: actor.id,
      notes: input.notes || `Fulfilled ${input.quantity} unit(s) from batch ${batchNumber}`,
      createdAt: now,
    };
    const history = RequestService.statusHistoryStore.get(id) || [];
    history.push(historyEntry);
    RequestService.statusHistoryStore.set(id, history);

    const txRecord: RequestTransactionRecord = {
      id: randomUUID(),
      requestId: id,
      requestItemId: storeItem.id,
      facilityId: storeRecord.facilityId,
      inventoryType: storeRecord.requestType,
      batchId: input.batchId,
      batchNumber,
      quantityFulfilled: input.quantity,
      status: 'CONFIRMED',
      actorId: actor.id,
      idempotencyKey: input.idempotencyKey ?? null,
      notes: input.notes ?? null,
      createdAt: now,
    };
    const txs = RequestService.transactionsStore.get(id) || [];
    txs.push(txRecord);
    RequestService.transactionsStore.set(id, txs);

    return {
      ...storeRecord,
      statusHistory: [...history],
      transactions: [...txs],
    };
  }

  public async getRequestTransactions(
    id: string,
    actor: AuthUser
  ): Promise<RequestTransactionRecord[]> {
    const req = await this.getRequestById(id, actor);
    return req.transactions || [];
  }

  public async getFacilityTransactions(
    facilityId: string,
    actor: AuthUser
  ): Promise<RequestTransactionRecord[]> {
    await this.facilityService.getFacilityById(facilityId);
    await this.verifyFacilityStaffAccess(facilityId, actor);

    if (RequestService.isPostgres()) {
      const prisma = getPrismaClient();
      const logs = await prisma.auditLog.findMany({
        where: { entityType: 'REQUEST_FULFILMENT' },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      return logs
        .filter((log) => {
          const d = (log.details || {}) as Record<string, unknown>;
          return d.facilityId === facilityId;
        })
        .map((log) => {
          const d = (log.details || {}) as Record<string, unknown>;
          return {
            id: log.id,
            requestId: log.entityId,
            requestItemId: String(d.requestItemId || ''),
            facilityId,
            inventoryType: (d.inventoryType as 'BLOOD' | 'MEDICINE') || 'BLOOD',
            batchId: String(d.batchId || ''),
            batchNumber: d.batchNumber ? String(d.batchNumber) : null,
            quantityFulfilled: Number(d.quantityFulfilled || 0),
            status: 'CONFIRMED',
            actorId: log.actorId,
            idempotencyKey: d.idempotencyKey ? String(d.idempotencyKey) : null,
            notes: d.notes ? String(d.notes) : null,
            createdAt: log.createdAt,
          };
        });
    }

    const result: RequestTransactionRecord[] = [];
    for (const txs of RequestService.transactionsStore.values()) {
      for (const tx of txs) {
        if (tx.facilityId === facilityId) {
          result.push(tx);
        }
      }
    }
    return result.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}

