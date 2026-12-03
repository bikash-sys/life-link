import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { FacilityDashboard } from './components/FacilityDashboard';
import { apiClient } from './api/client';
import { AuthUser, RequestRecord } from './types/api';

describe('FacilityDashboard Hospital Request Redesign', () => {
  const hospitalUser: AuthUser = {
    id: 'hosp-user-1',
    email: 'apollo@example.com',
    fullName: 'Apollo Hospital',
    phone: '+91-80-11111111',
    role: 'HOSPITAL',
    facilityId: 'fac-a',
    hospitalName: 'Apollo Metro Hospital',
    approvalStatus: 'APPROVED',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders summary cards, stock-aware Approve buttons, ineligibleReason, and ownership locks', async () => {
    vi.spyOn(apiClient, 'listFacilities').mockResolvedValue([]);

    const mockRequests: RequestRecord[] = [
      {
        id: 'req-1',
        requestNumber: 'REQ-1001',
        requesterId: 'pat-1',
        requesterName: 'Ravi Kumar',
        facilityId: 'fac-b',
        facilityName: 'Fortis Care',
        facilityCity: 'Mumbai',
        requestType: 'BLOOD',
        requestScope: 'NATIONWIDE',
        requesterCity: 'Delhi',
        urgency: 'CRITICAL',
        status: 'PENDING',
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
        items: [
          {
            id: 'item-1',
            requestId: 'req-1',
            bloodGroup: 'A+',
            bloodComponentId: 'comp-1',
            bloodComponentCode: 'WB',
            bloodComponentName: 'Whole Blood',
            quantityRequested: 2,
            quantityReserved: 0,
            quantityFulfilled: 0,
          },
        ],
        hospitalEligibility: {
          acceptedByThisHospital: false,
          acceptedByOtherHospital: false,
          canApprove: true,
          availableUnitsAtHospital: 5,
          ineligibleReason: null,
        },
      },
      {
        id: 'req-2',
        requestNumber: 'REQ-1002',
        requesterId: 'pat-2',
        requesterName: 'Anita Sharma',
        facilityId: 'fac-b',
        facilityName: 'Fortis Care',
        facilityCity: 'Mumbai',
        requestType: 'MEDICINE',
        requestScope: 'LOCAL',
        requesterCity: 'Mumbai',
        urgency: 'NORMAL',
        status: 'PENDING',
        createdAt: '2026-12-01T11:00:00.000Z',
        updatedAt: '2026-12-01T11:00:00.000Z',
        items: [
          {
            id: 'item-2',
            requestId: 'req-2',
            medicineId: 'med-1',
            medicineName: 'Dolo 650',
            medicineStrength: '650mg',
            quantityRequested: 10,
            quantityReserved: 0,
            quantityFulfilled: 0,
          },
        ],
        hospitalEligibility: {
          acceptedByThisHospital: false,
          acceptedByOtherHospital: false,
          canApprove: false,
          availableUnitsAtHospital: 2,
          ineligibleReason: 'Insufficient valid stock (need 10, have 2)',
        },
      },
      {
        id: 'req-3',
        requestNumber: 'REQ-1003',
        requesterId: 'pat-3',
        requesterName: 'Vikram Singh',
        facilityId: 'fac-a',
        facilityName: 'Apollo Metro Hospital',
        facilityCity: 'Bengaluru',
        requestType: 'BLOOD',
        requestScope: 'LOCAL',
        requesterCity: 'Bengaluru',
        urgency: 'URGENT',
        status: 'APPROVED',
        createdAt: '2026-12-01T12:00:00.000Z',
        updatedAt: '2026-12-01T12:00:00.000Z',
        items: [
          {
            id: 'item-3',
            requestId: 'req-3',
            bloodGroup: 'O-',
            bloodComponentId: 'comp-1',
            bloodComponentCode: 'WB',
            bloodComponentName: 'Whole Blood',
            quantityRequested: 1,
            quantityReserved: 1,
            quantityFulfilled: 0,
          },
        ],
        hospitalEligibility: {
          acceptedByThisHospital: true,
          acceptedByOtherHospital: false,
          canApprove: false,
          availableUnitsAtHospital: 4,
          ineligibleReason: null,
        },
      },
      {
        id: 'req-4',
        requestNumber: 'REQ-1004',
        requesterId: 'pat-4',
        requesterName: 'Meera Nair',
        facilityId: 'fac-b',
        facilityName: 'Fortis Care',
        facilityCity: 'Mumbai',
        requestType: 'MEDICINE',
        requestScope: 'NATIONWIDE',
        requesterCity: 'Pune',
        urgency: 'NORMAL',
        status: 'APPROVED',
        createdAt: '2026-12-01T13:00:00.000Z',
        updatedAt: '2026-12-01T13:00:00.000Z',
        items: [
          {
            id: 'item-4',
            requestId: 'req-4',
            medicineId: 'med-1',
            medicineName: 'Dolo 650',
            medicineStrength: '650mg',
            quantityRequested: 4,
            quantityReserved: 4,
            quantityFulfilled: 0,
          },
        ],
        hospitalEligibility: {
          acceptedByThisHospital: false,
          acceptedByOtherHospital: true,
          canApprove: false,
          availableUnitsAtHospital: 0,
          ineligibleReason: 'Already accepted by another hospital',
        },
      },
    ];

    vi.spyOn(apiClient, 'listRequests').mockResolvedValue({
      data: mockRequests,
      pagination: { total: 4, page: 1, totalPages: 1 },
    });

    render(<FacilityDashboard user={hospitalUser} />);

    await waitFor(() => {
      expect(screen.getByText('REQ-1001')).toBeInTheDocument();
    });

    expect(screen.getByText('Total Active Requests')).toBeInTheDocument();
    expect(screen.getByText('Fulfillable by Your Hospital')).toBeInTheDocument();
    expect(screen.getByText('Accepted by This Hospital')).toBeInTheDocument();
    expect(screen.getByText('Accepted by Other Hospitals')).toBeInTheDocument();

    const approveButtons = screen.getAllByRole('button', { name: /approve/i });
    expect(approveButtons).toHaveLength(2);
    expect(approveButtons[0]).not.toBeDisabled();
    expect(approveButtons[1]).toBeDisabled();

    expect(screen.getByText('Insufficient valid stock (need 10, have 2)')).toBeInTheDocument();
    expect(screen.getByText(/Accepted by You/i)).toBeInTheDocument();
    expect(screen.getByText(/Accepted by Fortis Care/i)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^fulfil$/i })).toHaveLength(1);
  });
});
