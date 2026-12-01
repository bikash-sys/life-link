import {
  ActivityFeedItem,
  AuthUser,
  HospitalApplication,
  HospitalApprovalStatus,
  BloodComponent,
  BloodFacilityMatch,
  BloodGroup,
  BloodInventoryBatch,
  DashboardSummary,
  Facility,
  Medicine,
  MedicineFacilityMatch,
  MedicineInventoryBatch,
  RequestRecord,
  RequestStatus,
  RequestType,
  UrgencyLevel,
} from '../types/api';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';
const TOKEN_KEY = 'lifelink_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const firstIssue = Array.isArray(body.errors) && body.errors.length > 0
      ? `${body.errors[0].path ? body.errors[0].path + ': ' : ''}${body.errors[0].message}`
      : null;
    const err = new Error(firstIssue || body.message || `Request failed (${res.status})`) as Error & {
      errors?: Array<{ path?: string; message: string }>;
    };
    if (Array.isArray(body.errors)) {
      err.errors = body.errors;
    }
    throw err;
  }

  return body as T;
}

export const apiClient = {
  async login(email: string, password: string): Promise<{ user: AuthUser; token: string }> {
    const res = await apiFetch<{ data: { user: AuthUser; token: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    return res.data;
  },

  async register(payload: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
  }): Promise<{ user: AuthUser; token: string }> {
    const res = await apiFetch<{ data: { user: AuthUser; token: string } }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async registerHospital(payload: {
    hospitalName: string;
    email: string;
    contactPerson: string;
    phone: string;
    address: string;
    password: string;
  }): Promise<{ message: string; hospital: AuthUser }> {
    const res = await apiFetch<{ message: string; data: AuthUser }>('/auth/register-hospital', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { message: res.message, hospital: res.data };
  },

  async listHospitalApplications(
    status?: HospitalApprovalStatus | 'ALL',
    search?: string
  ): Promise<HospitalApplication[]> {
    const params = new URLSearchParams();
    if (status && status !== 'ALL') {
      params.set('status', status);
    }
    if (search && search.trim()) {
      params.set('search', search.trim());
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch<{ data: { hospitals: HospitalApplication[] } }>(`/admin/hospitals${query}`);
    return res.data.hospitals;
  },

  async getAdminStats(): Promise<{
    totalUsers: number;
    totalHospitals: number;
    pendingHospitals: number;
    approvedHospitals: number;
    rejectedHospitals: number;
  }> {
    const res = await apiFetch<{
      data: {
        stats: {
          totalUsers: number;
          totalHospitals: number;
          pendingHospitals: number;
          approvedHospitals: number;
          rejectedHospitals: number;
        };
      };
    }>('/admin/stats');
    return res.data.stats;
  },

  async approveHospital(id: string): Promise<HospitalApplication> {
    const res = await apiFetch<{ data: { hospital: HospitalApplication } }>(`/admin/hospitals/${id}/approve`, {
      method: 'POST',
    });
    return res.data.hospital;
  },

  async rejectHospital(id: string, reason?: string): Promise<HospitalApplication> {
    const res = await apiFetch<{ data: { hospital: HospitalApplication } }>(`/admin/hospitals/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    return res.data.hospital;
  },

  async getMe(): Promise<AuthUser> {
    const res = await apiFetch<{ data: { user: AuthUser } }>('/auth/me');
    return res.data.user;
  },

  async updateProfile(payload: {
    fullName?: string;
    phone?: string;
    contactPerson?: string;
    address?: string;
  }): Promise<AuthUser> {
    const res = await apiFetch<{ data: { user: AuthUser } }>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data.user;
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    return apiFetch<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getDashboardSummary(): Promise<DashboardSummary> {
    const res = await apiFetch<{ data: DashboardSummary }>('/dashboard/summary');
    return res.data;
  },

  async listActivities(params?: {
    type?: string;
    search?: string;
    limit?: number;
  }): Promise<ActivityFeedItem[]> {
    const qs = new URLSearchParams();
    if (params?.type && params.type !== 'ALL') qs.set('type', params.type);
    if (params?.search && params.search.trim()) qs.set('search', params.search.trim());
    if (params?.limit) qs.set('limit', String(params.limit));
    const query = qs.toString() ? `?${qs.toString()}` : '';
    const res = await apiFetch<{ data: ActivityFeedItem[] }>(`/activity${query}`);
    return res.data;
  },

  async listFacilities(params?: {
    search?: string;
    facilityType?: string;
    city?: string;
    isVerified?: boolean;
    page?: number;
    limit?: number;
  }): Promise<Facility[]> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.facilityType && params.facilityType !== 'ALL') qs.set('facilityType', params.facilityType);
    if (params?.city) qs.set('city', params.city);
    if (params?.isVerified !== undefined) qs.set('isVerified', String(params.isVerified));
    qs.set('page', String(params?.page || 1));
    qs.set('limit', String(params?.limit || 100));
    const res = await apiFetch<{ data: Facility[] }>(`/facilities?${qs.toString()}`);
    return res.data;
  },

  async createFacility(payload: {
    name: string;
    facilityType: 'HOSPITAL' | 'BLOOD_BANK' | 'PHARMACY';
    address: string;
    city: string;
    state: string;
    postalCode?: string;
    contactPhone: string;
    contactEmail?: string;
  }): Promise<Facility> {
    const res = await apiFetch<{ data: Facility }>('/facilities', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async updateFacility(
    id: string,
    payload: Partial<{
      name: string;
      facilityType: 'HOSPITAL' | 'BLOOD_BANK' | 'PHARMACY';
      address: string;
      city: string;
      state: string;
      postalCode: string | null;
      contactPhone: string;
      contactEmail: string | null;
    }>
  ): Promise<Facility> {
    const res = await apiFetch<{ data: Facility }>(`/facilities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async verifyFacility(id: string, isVerified: boolean): Promise<Facility> {
    const res = await apiFetch<{ data: Facility }>(`/facilities/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ isVerified }),
    });
    return res.data;
  },

  async deleteFacility(id: string): Promise<void> {
    await apiFetch(`/facilities/${id}`, { method: 'DELETE' });
  },

  async listBloodComponents(): Promise<BloodComponent[]> {
    const res = await apiFetch<{ data: BloodComponent[] }>('/blood-components');
    return res.data;
  },

  async listBloodInventory(params?: {
    facilityId?: string;
    bloodGroup?: BloodGroup | '';
    componentCode?: string;
    status?: string;
    availableOnly?: boolean;
    excludeExpired?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    data: BloodInventoryBatch[];
    pagination: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const qs = new URLSearchParams();
    if (params?.facilityId) qs.set('facilityId', params.facilityId);
    if (params?.bloodGroup) qs.set('bloodGroup', params.bloodGroup);
    if (params?.componentCode && params.componentCode !== 'ALL') qs.set('componentCode', params.componentCode);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.availableOnly) qs.set('availableOnly', 'true');
    if (params?.excludeExpired) qs.set('excludeExpired', 'true');
    if (params?.search) qs.set('search', params.search);
    qs.set('page', String(params?.page || 1));
    qs.set('limit', String(params?.limit || 100));
    return apiFetch(`/blood-inventory?${qs.toString()}`);
  },

  async createBloodBatch(payload: {
    facilityId: string;
    componentId: string;
    bloodGroup: BloodGroup;
    batchNumber: string;
    totalUnits: number;
    collectionDate: string;
    expiryDate: string;
    storageLocation?: string;
  }): Promise<BloodInventoryBatch> {
    const res = await apiFetch<{ data: BloodInventoryBatch }>('/blood-inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async updateBloodBatch(
    id: string,
    payload: {
      totalUnits?: number;
      status?: 'AVAILABLE' | 'RESERVED' | 'EXPIRED' | 'QUARANTINED';
      storageLocation?: string | null;
      notes?: string;
    }
  ): Promise<BloodInventoryBatch> {
    const res = await apiFetch<{ data: BloodInventoryBatch }>(`/blood-inventory/${id}/stock`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async deleteBloodBatch(id: string): Promise<void> {
    await apiFetch(`/blood-inventory/${id}`, { method: 'DELETE' });
  },

  async listMedicines(): Promise<Medicine[]> {
    const res = await apiFetch<{ data: Medicine[] }>('/medicines?limit=100');
    return res.data;
  },

  async createMedicine(payload: {
    name: string;
    genericName: string;
    dosageForm: 'TABLET' | 'CAPSULE' | 'INJECTION' | 'SYRUP' | 'VIAL' | 'IV_INFUSION';
    strength: string;
    manufacturer?: string;
    category?: string;
    description?: string;
  }): Promise<Medicine> {
    const res = await apiFetch<{ data: Medicine }>('/medicines', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async listMedicineInventory(params?: {
    facilityId?: string;
    medicineId?: string;
    dosageForm?: string;
    status?: string;
    availableOnly?: boolean;
    excludeExpired?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    data: MedicineInventoryBatch[];
    pagination: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const qs = new URLSearchParams();
    if (params?.facilityId) qs.set('facilityId', params.facilityId);
    if (params?.medicineId) qs.set('medicineId', params.medicineId);
    if (params?.dosageForm && params.dosageForm !== 'ALL') qs.set('dosageForm', params.dosageForm);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.availableOnly) qs.set('availableOnly', 'true');
    if (params?.excludeExpired) qs.set('excludeExpired', 'true');
    if (params?.search) qs.set('search', params.search);
    qs.set('page', String(params?.page || 1));
    qs.set('limit', String(params?.limit || 100));
    return apiFetch(`/medicine-inventory?${qs.toString()}`);
  },

  async createMedicineBatch(payload: {
    facilityId: string;
    medicineId: string;
    batchNumber: string;
    totalUnits: number;
    expiryDate: string;
    storageLocation?: string;
  }): Promise<MedicineInventoryBatch> {
    const res = await apiFetch<{ data: MedicineInventoryBatch }>('/medicine-inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async updateMedicineBatch(
    id: string,
    payload: {
      totalUnits?: number;
      status?: 'AVAILABLE' | 'RESERVED' | 'EXPIRED' | 'QUARANTINED';
      storageLocation?: string | null;
      notes?: string;
    }
  ): Promise<MedicineInventoryBatch> {
    const res = await apiFetch<{ data: MedicineInventoryBatch }>(`/medicine-inventory/${id}/stock`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async deleteMedicineBatch(id: string): Promise<void> {
    await apiFetch(`/medicine-inventory/${id}`, { method: 'DELETE' });
  },

  async listFacilityBloodInventory(facilityId: string): Promise<BloodInventoryBatch[]> {
    const res = await apiFetch<{ data: BloodInventoryBatch[] }>(
      `/facilities/${facilityId}/blood-inventory?availableOnly=true&excludeExpired=true&limit=100`
    );
    return res.data;
  },

  async listFacilityMedicineInventory(facilityId: string): Promise<MedicineInventoryBatch[]> {
    const res = await apiFetch<{ data: MedicineInventoryBatch[] }>(
      `/facilities/${facilityId}/medicine-inventory?availableOnly=true&excludeExpired=true&limit=100`
    );
    return res.data;
  },

  async matchBlood(params: {
    bloodGroup: BloodGroup;
    componentId?: string;
    quantity: number;
    city?: string;
  }): Promise<{ compatibleDonorGroups: BloodGroup[]; matches: BloodFacilityMatch[] }> {
    const qs = new URLSearchParams({
      bloodGroup: params.bloodGroup,
      quantity: String(params.quantity),
    });
    if (params.componentId) qs.set('componentId', params.componentId);
    if (params.city) qs.set('city', params.city);
    const res = await apiFetch<{
      data: { compatibleDonorGroups: BloodGroup[]; matches: BloodFacilityMatch[] };
    }>(`/matching/blood?${qs.toString()}`);
    return res.data;
  },

  async matchMedicine(params: {
    medicineId: string;
    quantity: number;
    city?: string;
    allowPartial?: boolean;
  }): Promise<{ matches: MedicineFacilityMatch[] }> {
    const qs = new URLSearchParams({
      medicineId: params.medicineId,
      quantity: String(params.quantity),
      allowPartial: String(Boolean(params.allowPartial)),
    });
    if (params.city) qs.set('city', params.city);
    const res = await apiFetch<{ data: { matches: MedicineFacilityMatch[] } }>(
      `/matching/medicine?${qs.toString()}`
    );
    return res.data;
  },

  async createRequest(
    payload:
      | {
          requestType: 'BLOOD';
          facilityId: string;
          bloodGroup: BloodGroup;
          bloodComponentId?: string;
          componentId?: string;
          quantity: number;
          urgency: UrgencyLevel;
          clinicalNotes?: string;
        }
      | {
          requestType: 'MEDICINE';
          facilityId: string;
          medicineId: string;
          quantity: number;
          urgency: UrgencyLevel;
          clinicalNotes?: string;
        }
  ): Promise<RequestRecord> {
    const bodyPayload =
      payload.requestType === 'BLOOD'
        ? {
            ...payload,
            bloodComponentId: payload.bloodComponentId || payload.componentId,
            componentId: payload.componentId || payload.bloodComponentId,
          }
        : payload;

    const res = await apiFetch<{ data: RequestRecord }>('/requests', {
      method: 'POST',
      body: JSON.stringify(bodyPayload),
    });
    return res.data;
  },

  async listRequests(params?: {
    scope?: 'mine' | 'facility' | 'all';
    status?: RequestStatus | '';
    requestType?: RequestType | '';
    facilityId?: string;
    page?: number;
  }): Promise<{ data: RequestRecord[]; pagination: { total: number; page: number; totalPages: number } }> {
    const qs = new URLSearchParams();
    if (params?.scope) qs.set('scope', params.scope);
    if (params?.status) qs.set('status', params.status);
    if (params?.requestType) qs.set('requestType', params.requestType);
    if (params?.facilityId) qs.set('facilityId', params.facilityId);
    if (params?.page) qs.set('page', String(params.page));
    return apiFetch(`/requests?${qs.toString()}`);
  },

  async listFacilityRequests(
    facilityId: string,
    params?: { status?: RequestStatus | ''; requestType?: RequestType | '' }
  ): Promise<{ data: RequestRecord[] }> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.requestType) qs.set('requestType', params.requestType);
    return apiFetch(`/facilities/${facilityId}/requests?${qs.toString()}`);
  },

  async getRequestById(id: string): Promise<RequestRecord> {
    const res = await apiFetch<{ data: RequestRecord }>(`/requests/${id}`);
    return res.data;
  },

  async approveRequest(id: string, notes?: string): Promise<RequestRecord> {
    const res = await apiFetch<{ data: RequestRecord }>(`/requests/${id}/approve`, {
      method: 'PATCH',
      body: JSON.stringify(notes ? { notes } : {}),
    });
    return res.data;
  },

  async rejectRequest(id: string, reason: string): Promise<RequestRecord> {
    const res = await apiFetch<{ data: RequestRecord }>(`/requests/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
    return res.data;
  },

  async cancelRequest(id: string, notes?: string): Promise<RequestRecord> {
    const res = await apiFetch<{ data: RequestRecord }>(`/requests/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify(notes ? { notes } : {}),
    });
    return res.data;
  },

  async fulfilRequest(
    id: string,
    payload: { batchId: string; quantity: number; notes?: string; idempotencyKey?: string }
  ): Promise<RequestRecord> {
    const res = await apiFetch<{ data: RequestRecord }>(`/requests/${id}/fulfil`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
};

