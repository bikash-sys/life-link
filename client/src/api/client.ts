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
    throw new Error(firstIssue || body.message || `Request failed (${res.status})`);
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

  async listHospitalApplications(status?: HospitalApprovalStatus): Promise<HospitalApplication[]> {
    const query = status ? `?status=${status}` : '';
    const res = await apiFetch<{ data: { hospitals: HospitalApplication[] } }>(`/admin/hospitals${query}`);
    return res.data.hospitals;
  },

  async approveHospital(id: string): Promise<HospitalApplication> {
    const res = await apiFetch<{ data: { hospital: HospitalApplication } }>(`/admin/hospitals/${id}/approve`, {
      method: 'POST',
    });
    return res.data.hospital;
  },

  async rejectHospital(id: string): Promise<HospitalApplication> {
    const res = await apiFetch<{ data: { hospital: HospitalApplication } }>(`/admin/hospitals/${id}/reject`, {
      method: 'POST',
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
          bloodComponentId: string;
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
    const res = await apiFetch<{ data: RequestRecord }>('/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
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

