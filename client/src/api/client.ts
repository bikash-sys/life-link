import {
  AuthUser,
  HospitalApplication,
  HospitalApprovalStatus,
  BloodComponent,
  BloodFacilityMatch,
  BloodGroup,
  BloodInventoryBatch,
  Facility,
  Medicine,
  MedicineFacilityMatch,
  MedicineInventoryBatch,
  RequestRecord,
  RequestStatus,
  RequestType,
  RequestScope,
  UrgencyLevel,
  SheetColumnMapping,
  SheetPreviewResult,
  MyFacilitySheetInfo,
} from '../types/api';

function resolveApiBase(): string {
  const configured = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '').trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (import.meta.env.PROD) {
    throw new Error(
      'VITE_API_URL is not configured for production build. Set VITE_API_URL in Vercel environment variables.'
    );
  }
  return 'http://localhost:5001/api';
}

const API_BASE = resolveApiBase();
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

  async loginWithGoogle(idToken: string): Promise<{ user: AuthUser; token: string }> {
    const res = await apiFetch<{ data: { user: AuthUser; token: string } }>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    return res.data;
  },

  async register(payload: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    city?: string;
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
    city?: string;
    state?: string;
    postalCode?: string;
    password: string;
    sheetUrl?: string;
    sheetMapping?: SheetColumnMapping;
    latitude?: number | null;
    longitude?: number | null;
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

  async listFacilities(): Promise<Facility[]> {
    const res = await apiFetch<{ data: Facility[] }>('/facilities?limit=100');
    return res.data;
  },

  async listBloodComponents(): Promise<BloodComponent[]> {
    const res = await apiFetch<{ data: BloodComponent[] }>('/blood-components');
    return res.data;
  },

  async listMedicines(): Promise<Medicine[]> {
    const res = await apiFetch<{ data: Medicine[] }>('/medicines?limit=100');
    return res.data;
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
          requestScope?: RequestScope;
          requesterCity?: string;
          urgency: UrgencyLevel;
          clinicalNotes?: string;
        }
      | {
          requestType: 'MEDICINE';
          facilityId: string;
          medicineId: string;
          quantity: number;
          requestScope?: RequestScope;
          requesterCity?: string;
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
    urgency?: UrgencyLevel | '';
    search?: string;
    facilityId?: string;
    page?: number;
  }): Promise<{ data: RequestRecord[]; pagination: { total: number; page: number; totalPages: number } }> {
    const qs = new URLSearchParams();
    if (params?.scope) qs.set('scope', params.scope);
    if (params?.status) qs.set('status', params.status);
    if (params?.requestType) qs.set('requestType', params.requestType);
    if (params?.urgency) qs.set('urgency', params.urgency);
    if (params?.search && params.search.trim()) qs.set('search', params.search.trim());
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

  async getAdminOverview(): Promise<{
    stats: any;
    recentRegistrations: any[];
    recentRequests: any[];
  }> {
    const res = await apiFetch<{ data: { stats: any; recentRegistrations: any[]; recentRequests: any[] } }>('/admin/overview');
    return res.data;
  },

  async listUsers(params?: {
    role?: string;
    status?: string;
    search?: string;
    createdFrom?: string;
    createdTo?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ data: any[]; total: number }> {
    const qs = new URLSearchParams();
    if (params?.role) qs.set('role', params.role);
    if (params?.status) qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    if (params?.createdFrom) qs.set('createdFrom', params.createdFrom);
    if (params?.createdTo) qs.set('createdTo', params.createdTo);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    return apiFetch(`/admin/users?${qs.toString()}`);
  },

  async getUserDetails(id: string): Promise<any> {
    const res = await apiFetch<{ data: any }>(`/admin/users/${id}`);
    return res.data;
  },

  async updateUser(
    id: string,
    updates: {
      fullName?: string;
      phone?: string;
      status?: 'ACTIVE' | 'SUSPENDED';
      role?: string;
      hospitalName?: string;
      contactPerson?: string;
      address?: string;
    }
  ): Promise<any> {
    const res = await apiFetch<{ data: { user: any } }>(`/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return res.data.user;
  },

  async resetUserPassword(id: string, newPassword: string): Promise<void> {
    await apiFetch(`/admin/users/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
  },

  async deleteUser(id: string): Promise<void> {
    await apiFetch(`/admin/users/${id}`, { method: 'DELETE' });
  },

  async getHospitalDetails(id: string): Promise<any> {
    const res = await apiFetch<{ data: any }>(`/admin/hospitals/${id}`);
    return res.data;
  },

  async updateMyProfile(updates: { fullName?: string; phone?: string }): Promise<AuthUser> {
    const res = await apiFetch<{ data: { user: AuthUser } }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return res.data.user;
  },

  async changeMyPassword(currentPassword: string, newPassword: string): Promise<void> {
    await apiFetch('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async checkBloodAvailability(params: {
    bloodGroup: BloodGroup;
    componentId?: string;
    quantity: number;
    city?: string;
    latitude?: number;
    longitude?: number;
  }): Promise<any> {
    const qs = new URLSearchParams({
      bloodGroup: params.bloodGroup,
      quantity: String(params.quantity),
    });
    if (params.componentId) qs.set('componentId', params.componentId);
    if (params.city) qs.set('city', params.city);
    if (typeof params.latitude === 'number') qs.set('latitude', String(params.latitude));
    if (typeof params.longitude === 'number') qs.set('longitude', String(params.longitude));
    const res = await apiFetch<{ data: any }>(`/availability/blood?${qs.toString()}`);
    return res.data;
  },

  async checkMedicineAvailability(params: {
    medicineId: string;
    quantity: number;
    city?: string;
    allowPartial?: boolean;
    latitude?: number;
    longitude?: number;
  }): Promise<any> {
    const qs = new URLSearchParams({
      medicineId: params.medicineId,
      quantity: String(params.quantity),
      allowPartial: String(Boolean(params.allowPartial)),
    });
    if (params.city) qs.set('city', params.city);
    if (typeof params.latitude === 'number') qs.set('latitude', String(params.latitude));
    if (typeof params.longitude === 'number') qs.set('longitude', String(params.longitude));
    const res = await apiFetch<{ data: any }>(`/availability/medicine?${qs.toString()}`);
    return res.data;
  },

  async listAllAdminRequests(params?: {
    status?: RequestStatus | '';
    requestType?: RequestType | '';
    urgency?: UrgencyLevel | '';
    search?: string;
    date?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  }): Promise<{ data: RequestRecord[]; pagination: { total: number; page: number; totalPages: number } }> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.requestType) qs.set('requestType', params.requestType);
    if (params?.urgency) qs.set('urgency', params.urgency);
    if (params?.search) qs.set('search', params.search);
    if (params?.date) qs.set('date', params.date);
    if (params?.sortBy) qs.set('sortBy', params.sortBy);
    if (params?.sortOrder) qs.set('sortOrder', params.sortOrder);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return apiFetch(`/admin/requests?${qs.toString()}`);
  },

  async getAdminRequestById(id: string): Promise<RequestRecord> {
    const res = await apiFetch<{ data: RequestRecord }>(`/admin/requests/${id}`);
    return res.data;
  },

  async adminApproveRequest(id: string, notes?: string): Promise<RequestRecord> {
    const res = await apiFetch<{ data: RequestRecord }>(`/admin/requests/${id}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    });
    return res.data;
  },

  async adminRejectRequest(id: string, notes?: string): Promise<RequestRecord> {
    const res = await apiFetch<{ data: RequestRecord }>(`/admin/requests/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    });
    return res.data;
  },

  async adminCancelRequest(id: string, notes?: string): Promise<RequestRecord> {
    const res = await apiFetch<{ data: RequestRecord }>(`/admin/requests/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    });
    return res.data;
  },

  async listBloodInventory(params?: { facilityId?: string; bloodGroup?: string; limit?: number }): Promise<BloodInventoryBatch[]> {
    const qs = new URLSearchParams();
    if (params?.facilityId) qs.set('facilityId', params.facilityId);
    if (params?.bloodGroup) qs.set('bloodGroup', params.bloodGroup);
    qs.set('limit', String(params?.limit || 100));
    const res = await apiFetch<{ data: BloodInventoryBatch[] }>(`/blood-inventory?${qs.toString()}`);
    return res.data;
  },

  async createBloodBatch(payload: {
    facilityId: string;
    componentId: string;
    bloodGroup: BloodGroup;
    batchNumber: string;
    totalUnits: number;
    collectionDate: string;
    expiryDate: string;
  }): Promise<BloodInventoryBatch> {
    const res = await apiFetch<{ data: BloodInventoryBatch }>('/blood-inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async listMedicineInventory(params?: { facilityId?: string; limit?: number }): Promise<MedicineInventoryBatch[]> {
    const qs = new URLSearchParams();
    if (params?.facilityId) qs.set('facilityId', params.facilityId);
    qs.set('limit', String(params?.limit || 100));
    const res = await apiFetch<{ data: MedicineInventoryBatch[] }>(`/medicine-inventory?${qs.toString()}`);
    return res.data;
  },

  async createMedicineBatch(payload: {
    facilityId: string;
    medicineId: string;
    batchNumber: string;
    totalUnits: number;
    expiryDate: string;
    manufacturer?: string;
  }): Promise<MedicineInventoryBatch> {
    const res = await apiFetch<{ data: MedicineInventoryBatch }>('/medicine-inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async getGoogleSheetTemplate(): Promise<{
    officialTemplateUrl: string;
    requiredColumns: string[];
    instructions: string[];
  }> {
    const res = await apiFetch<{
      data: {
        officialTemplateUrl: string;
        requiredColumns: string[];
        instructions: string[];
      };
    }>('/sheets/template');
    return res.data;
  },

  async previewGoogleSheet(
    sheetUrl: string,
    mapping?: SheetColumnMapping
  ): Promise<SheetPreviewResult> {
    const res = await apiFetch<{ data: SheetPreviewResult }>('/sheets/preview', {
      method: 'POST',
      body: JSON.stringify({ sheetUrl, mapping }),
    });
    return res.data;
  },

  async geocodeAddress(payload: {
    address: string;
    city?: string;
    state?: string;
    postalCode?: string;
  }): Promise<{ latitude: number; longitude: number } | null> {
    const res = await apiFetch<{ data: { latitude: number; longitude: number } | null }>(
      '/sheets/geocode',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.data;
  },

  async getMyFacilitySheet(): Promise<MyFacilitySheetInfo> {
    const res = await apiFetch<{ data: MyFacilitySheetInfo }>('/sheets/my-facility');
    return res.data;
  },

  async updateMyFacilitySheet(payload: {
    sheetUrl?: string;
    sheetMapping?: SheetColumnMapping | null;
    latitude?: number | null;
    longitude?: number | null;
    address?: string;
    city?: string;
    state?: string;
  }): Promise<{ updated: boolean; syncResult?: any }> {
    const res = await apiFetch<{ data: { updated: boolean; syncResult?: any } }>(
      '/sheets/my-facility',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return res.data;
  },

  async syncMyFacilitySheet(): Promise<{ synced: boolean; error?: string; preview?: SheetPreviewResult }> {
    const res = await apiFetch<{
      data: { synced: boolean; error?: string; preview?: SheetPreviewResult };
    }>('/sheets/my-facility/sync', {
      method: 'POST',
    });
    return res.data;
  },

  async adminSyncHospitalSheet(
    hospitalUserId: string
  ): Promise<{ synced: boolean; error?: string; preview?: SheetPreviewResult }> {
    const res = await apiFetch<{
      data: { synced: boolean; error?: string; preview?: SheetPreviewResult };
    }>(`/admin/hospitals/${hospitalUserId}/sync`, {
      method: 'POST',
    });
    return res.data;
  },
};

