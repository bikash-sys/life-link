import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AuthProvider } from './context/AuthContext';
import { MedicineInventoryPage } from './pages/MedicineInventoryPage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { SettingsPage } from './pages/SettingsPage';
import { RequestsPage } from './pages/RequestsPage';
import { apiClient } from './api/client';

describe('LifeLink All Navigation Pages Functional Tests', () => {
  beforeEach(() => {
    localStorage.clear();

    vi.spyOn(apiClient, 'getDashboardSummary').mockResolvedValue({
      metrics: {
        totalBloodUnits: 100,
        totalBloodBatches: 2,
        criticalBloodGroupsCount: 1,
        expiringBloodBatchesCount: 0,
        totalMedicineUnits: 320,
        totalMedicineBatches: 1,
        lowStockMedicinesCount: 0,
        activeRequestsCount: 1,
        totalFacilitiesCount: 1,
        verifiedFacilitiesCount: 1,
      },
      bloodGroups: [],
      medicineOverview: [],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders MedicineInventoryPage with live batches, search filter, and Add button for staff', async () => {
    vi.spyOn(apiClient, 'listMedicineInventory').mockResolvedValue({
      data: [
        {
          id: 'mb-1',
          facilityId: 'fac-1',
          facilityName: 'Metro Pharmacy Hub',
          medicineId: 'med-1',
          batchNumber: 'MED-2026-PARA-01',
          totalUnits: 120,
          reservedUnits: 0,
          availableUnits: 120,
          expiryDate: '2027-06-01',
          storageLocation: 'Rack P-01',
          status: 'AVAILABLE',
          medicine: {
            id: 'med-1',
            name: 'Paracetamol 500mg',
            genericName: 'Acetaminophen',
            dosageForm: 'TABLET',
            strength: '500 mg',
          },
        },
      ],
      pagination: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });
    vi.spyOn(apiClient, 'listMedicines').mockResolvedValue([
      {
        id: 'med-1',
        name: 'Paracetamol 500mg',
        genericName: 'Acetaminophen',
        dosageForm: 'TABLET',
        strength: '500 mg',
      },
    ]);
    vi.spyOn(apiClient, 'listFacilities').mockResolvedValue([
      {
        id: 'fac-1',
        name: 'Metro Pharmacy Hub',
        facilityType: 'PHARMACY',
        address: '88 Clinical Plaza',
        city: 'Riverdale',
        state: 'Central',
        contactPhone: '+1-555-0399',
        isVerified: true,
      },
    ]);

    localStorage.setItem(
      'lifelink_auth_user',
      JSON.stringify({
        id: 'staff-1',
        name: 'Metro Pharmacist',
        email: 'pharm@lifelink.org',
        role: 'FACILITY_STAFF',
        facilityId: 'fac-1',
      })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/medicine-inventory']}>
          <MedicineInventoryPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('MED-2026-PARA-01')).toBeInTheDocument();
    });
    expect(screen.getByText('Paracetamol 500mg')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add Medicine Batch/i })).toBeInTheDocument();
  });

  it('renders FacilitiesPage with registered facilities from backend and stock inspection', async () => {
    vi.spyOn(apiClient, 'listFacilities').mockResolvedValue([
      {
        id: 'fac-1',
        name: 'Mercy General Hospital',
        facilityType: 'HOSPITAL',
        address: '450 Medical Blvd',
        city: 'Metropolis',
        state: 'Central',
        contactPhone: '+1-555-7788',
        isVerified: true,
      },
    ]);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/facilities']}>
          <FacilitiesPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Mercy General Hospital')).toBeInTheDocument();
    });
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /View Stock/i })).toBeInTheDocument();
  });

  it('renders ActivityLogsPage with real empty state when no logs exist (no fake records)', async () => {
    vi.spyOn(apiClient, 'listActivities').mockResolvedValue([]);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/activity']}>
          <ActivityLogsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('No activity records found')).toBeInTheDocument();
    });
  });

  it('renders SettingsPage profile form for signed-in user and saves profile updates', async () => {
    localStorage.setItem(
      'lifelink_auth_user',
      JSON.stringify({
        id: 'user-1',
        name: 'Jane Doe',
        email: 'donor.jane@example.com',
        phone: '+1-555-0188',
        role: 'USER',
      })
    );
    vi.spyOn(apiClient, 'getMe').mockResolvedValue({
      id: 'user-1',
      email: 'donor.jane@example.com',
      fullName: 'Jane Doe',
      phone: '+1-555-0188',
      role: 'USER',
    });
    const updateSpy = vi.spyOn(apiClient, 'updateProfile').mockResolvedValue({
      id: 'user-1',
      email: 'donor.jane@example.com',
      fullName: 'Jane Updated',
      phone: '+1-555-0199',
      role: 'USER',
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/settings']}>
          <SettingsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Full Name/i)).toHaveValue('Jane Doe');
    });

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Jane Updated' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Profile/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText(/Account profile updated and saved/i)).toBeInTheDocument();
  });

  it('renders Sign In prompt on RequestsPage when unauthenticated instead of failing API calls', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/requests']}>
          <RequestsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Sign In Required for Clinical Requisitions')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Sign In to Continue/i })).toBeInTheDocument();
  });
});
