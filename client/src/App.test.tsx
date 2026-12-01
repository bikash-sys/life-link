import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import App from './App';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { BloodInventoryPage } from './pages/BloodInventoryPage';
import { AuthProvider } from './context/AuthContext';
import { MemoryRouter } from 'react-router-dom';
import { apiClient } from './api/client';

describe('LifeLink Frontend Application Foundation & Live API Integration', () => {
  beforeEach(() => {
    localStorage.clear();

    vi.spyOn(apiClient, 'getDashboardSummary').mockResolvedValue({
      metrics: {
        totalBloodUnits: 1284,
        totalBloodBatches: 12,
        criticalBloodGroupsCount: 3,
        expiringBloodBatchesCount: 2,
        totalMedicineUnits: 486,
        totalMedicineBatches: 8,
        lowStockMedicinesCount: 1,
        activeRequestsCount: 27,
        totalFacilitiesCount: 3,
        verifiedFacilitiesCount: 3,
      },
      bloodGroups: [
        { bloodGroup: 'A+', units: 182, status: 'Healthy', minThreshold: 40 },
        { bloodGroup: 'A-', units: 22, status: 'Low', minThreshold: 25 },
        { bloodGroup: 'B+', units: 164, status: 'Healthy', minThreshold: 40 },
        { bloodGroup: 'B-', units: 18, status: 'Low', minThreshold: 25 },
        { bloodGroup: 'AB+', units: 95, status: 'Healthy', minThreshold: 20 },
        { bloodGroup: 'AB-', units: 6, status: 'Critical', minThreshold: 15 },
        { bloodGroup: 'O+', units: 210, status: 'Healthy', minThreshold: 50 },
        { bloodGroup: 'O-', units: 21, status: 'Critical', minThreshold: 35 },
      ],
      medicineOverview: [
        {
          id: 'med-batch-1',
          name: 'Paracetamol',
          category: 'Analgesic',
          dosageForm: 'TABLET',
          availableQuantity: 320,
          unit: 'units',
          expiry: '2027-06-01',
          status: 'Available',
          facility: 'Metro Pharmacy',
        },
        {
          id: 'med-batch-2',
          name: 'Amoxicillin',
          category: 'Antibiotic',
          dosageForm: 'CAPSULE',
          availableQuantity: 22,
          unit: 'units',
          expiry: '2027-03-15',
          status: 'Low',
          facility: 'Metro Pharmacy',
        },
        {
          id: 'med-batch-3',
          name: 'Insulin (Regular)',
          category: 'Endocrine',
          dosageForm: 'VIAL',
          availableQuantity: 55,
          unit: 'units',
          expiry: '2027-01-10',
          status: 'Available',
          facility: 'City Central Blood Bank',
        },
        {
          id: 'med-batch-4',
          name: 'ORS (Oral Rehydration Salts)',
          category: 'Electrolytes',
          dosageForm: 'SYRUP',
          availableQuantity: 180,
          unit: 'units',
          expiry: '2027-08-20',
          status: 'Available',
          facility: 'Mercy General Hospital',
        },
      ],
    });

    vi.spyOn(apiClient, 'listActivities').mockResolvedValue([
      {
        id: 'act-1',
        category: 'REQUEST',
        type: 'blood',
        action: 'STATUS_FULFILLED',
        title: 'Blood request fulfilled — O+',
        detail: '4 units dispatched',
        timestamp: '12m ago',
        actorName: 'Facility Staff',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'act-2',
        category: 'MEDICINE',
        type: 'medicine',
        action: 'UPDATE_STOCK',
        title: 'Medicine stock updated — Insulin',
        detail: '50 vials added',
        timestamp: '34m ago',
        actorName: 'Pharmacist',
        createdAt: new Date().toISOString(),
      },
    ]);

    vi.spyOn(apiClient, 'listFacilities').mockResolvedValue([
      {
        id: 'fac-1',
        name: 'City Central Blood Bank',
        facilityType: 'BLOOD_BANK',
        address: '120 Lifeline Ave',
        city: 'Metropolis',
        state: 'Central',
        contactPhone: '+1-555-0101',
        isVerified: true,
      },
    ]);

    vi.spyOn(apiClient, 'listBloodComponents').mockResolvedValue([
      {
        id: 'comp-prbc',
        code: 'PRBC',
        name: 'Packed Red Blood Cells',
        defaultShelfLifeDays: 42,
        storageTempCelsius: '2 to 6°C',
      },
      {
        id: 'comp-plt',
        code: 'PLATELETS',
        name: 'Platelet Concentrate',
        defaultShelfLifeDays: 5,
        storageTempCelsius: '20 to 24°C',
      },
    ]);

    vi.spyOn(apiClient, 'listBloodInventory').mockResolvedValue({
      data: [
        {
          id: 'batch-1',
          facilityId: 'fac-1',
          facilityName: 'City Central Blood Bank',
          componentId: 'comp-prbc',
          bloodGroup: 'O-',
          batchNumber: 'BLD-2026-PRBC-0101',
          totalUnits: 14,
          reservedUnits: 0,
          availableUnits: 14,
          collectionDate: '2026-11-10',
          expiryDate: '2026-12-25',
          storageLocation: 'Cold Vault 1',
          status: 'AVAILABLE',
          component: {
            id: 'comp-prbc',
            code: 'PRBC',
            name: 'Packed Red Blood Cells',
            defaultShelfLifeDays: 42,
            storageTempCelsius: '2 to 6°C',
          },
        },
        {
          id: 'batch-2',
          facilityId: 'fac-1',
          facilityName: 'City Central Blood Bank',
          componentId: 'comp-plt',
          bloodGroup: 'B+',
          batchNumber: 'BLD-2026-PLT-0103',
          totalUnits: 28,
          reservedUnits: 0,
          availableUnits: 28,
          collectionDate: '2026-11-15',
          expiryDate: '2026-11-20',
          storageLocation: 'Platelet Rack 1',
          status: 'AVAILABLE',
          component: {
            id: 'comp-plt',
            code: 'PLATELETS',
            name: 'Platelet Concentrate',
            defaultShelfLifeDays: 5,
            storageTempCelsius: '20 to 24°C',
          },
        },
        {
          id: 'batch-3',
          facilityId: 'fac-1',
          facilityName: 'City Central Blood Bank',
          componentId: 'comp-prbc',
          bloodGroup: 'A+',
          batchNumber: 'BLD-2026-PRBC-0104',
          totalUnits: 54,
          reservedUnits: 0,
          availableUnits: 54,
          collectionDate: '2026-11-08',
          expiryDate: '2026-12-20',
          storageLocation: 'Cold Vault 2',
          status: 'AVAILABLE',
          component: {
            id: 'comp-prbc',
            code: 'PRBC',
            name: 'Packed Red Blood Cells',
            defaultShelfLifeDays: 42,
            storageTempCelsius: '2 to 6°C',
          },
        },
      ],
      pagination: { total: 3, page: 1, limit: 100, totalPages: 1 },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the main dashboard with live API brand header, stats, and medical safety notice', async () => {
    await act(async () => {
      render(<App />);
    });

    await waitFor(() => {
      expect(screen.getByText('1,284 Units')).toBeInTheDocument();
    });

    expect(screen.getByText('LifeLink')).toBeInTheDocument();
    expect(screen.getByText(/Overview of blood and essential medicine availability/i)).toBeInTheDocument();
    expect(screen.getByText(/Medical Safety Notice:/i)).toBeInTheDocument();
    expect(screen.getByText('Total Blood Units')).toBeInTheDocument();
    expect(screen.getByText('Critical Blood Groups')).toBeInTheDocument();
    expect(screen.getByText('3 Groups')).toBeInTheDocument();
    expect(screen.getByText('Medicines Available')).toBeInTheDocument();
    expect(screen.getByText('486 Items')).toBeInTheDocument();
    expect(screen.getByText('Active Requests')).toBeInTheDocument();
    expect(screen.getByText('27 Requests')).toBeInTheDocument();
  });

  it('renders blood inventory groups and status levels from live API data', async () => {
    await act(async () => {
      render(<App />);
    });

    await waitFor(() => {
      expect(screen.getByText('A+')).toBeInTheDocument();
    });

    expect(screen.getByText('O-')).toBeInTheDocument();
    expect(screen.getByText('AB-')).toBeInTheDocument();
    expect(screen.getByText('182')).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
  });

  it('renders medicine inventory table with fetched formulations', async () => {
    await act(async () => {
      render(<App />);
    });

    await waitFor(() => {
      expect(screen.getByText('Paracetamol')).toBeInTheDocument();
    });

    expect(screen.getByText('Amoxicillin')).toBeInTheDocument();
    expect(screen.getByText('Insulin (Regular)')).toBeInTheDocument();
    expect(screen.getByText('ORS (Oral Rehydration Salts)')).toBeInTheDocument();
  });

  it('renders recent activity feed entries from /api/activity', async () => {
    await act(async () => {
      render(<App />);
    });

    await waitFor(() => {
      expect(screen.getByText(/Blood request fulfilled — O\+/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/Medicine stock updated — Insulin/i)).toBeInTheDocument();
  });

  it('renders the login page with credentials form and tagline', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    expect(screen.getByText('Connecting Blood, Medicine and Care.')).toBeInTheDocument();
    expect(screen.getByText('Sign In to Platform')).toBeInTheDocument();
    expect(screen.getByLabelText(/Email \/ User ID/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.getByText('Forgot password?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Access Dashboard/i })).toBeInTheDocument();
  });

  it('renders all 7 sidebar navigation items on the dashboard', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/dashboard']}>
            <DashboardPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    expect(screen.getByRole('button', { name: /^Dashboard$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Blood Inventory$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Medicine Inventory$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Requests$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Facilities$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Activity \/ Logs$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Settings$/i })).toBeInTheDocument();
  });

  it('renders Blood Inventory page with breadcrumb and Add button for authorized hospital user', async () => {
    localStorage.setItem(
      'lifelink_auth_user',
      JSON.stringify({
        id: 'hosp-1',
        name: 'Mercy General Hospital',
        email: 'contact@mercygeneral.org',
        role: 'HOSPITAL',
        approvalStatus: 'APPROVED',
        facilityId: 'fac-1',
      })
    );

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    await waitFor(() => {
      expect(screen.getByText('BLD-2026-PRBC-0101')).toBeInTheDocument();
    });

    expect(screen.getAllByText('Blood Inventory').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add Blood Unit/i })).toBeInTheDocument();
  });

  it('renders overview strip and blood batch table records from backend API', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    await waitFor(() => {
      expect(screen.getByText('BLD-2026-PRBC-0101')).toBeInTheDocument();
    });

    expect(screen.getByText('Total Available Units')).toBeInTheDocument();
    expect(screen.getByText('Active Batches')).toBeInTheDocument();
    expect(screen.getByText('Groups Below Safe Reserve')).toBeInTheDocument();
    expect(screen.getByText(/Batches Expiring Soon/i)).toBeInTheDocument();
    expect(screen.getByText('BLD-2026-PLT-0103')).toBeInTheDocument();
  });

  it('filters blood batches by ABO/Rh group chip selection', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    await waitFor(() => {
      expect(screen.getByText('BLD-2026-PRBC-0101')).toBeInTheDocument();
    });

    const oNegChip = screen.getByRole('radio', { name: /O-/i });
    await act(async () => {
      fireEvent.click(oNegChip);
    });

    expect(screen.getByText('BLD-2026-PRBC-0101')).toBeInTheDocument();
    expect(screen.queryByText('BLD-2026-PRBC-0104')).not.toBeInTheDocument();
  });

  it('filters blood batches using the live search input', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    await waitFor(() => {
      expect(screen.getByText('BLD-2026-PLT-0103')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Search by batch ID/i);
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Platelet' } });
    });

    expect(screen.getByText('BLD-2026-PLT-0103')).toBeInTheDocument();
    expect(screen.queryByText('BLD-2026-PRBC-0101')).not.toBeInTheDocument();
  });

  it('opens Add Blood Unit modal with validation and real component list for authorized user', async () => {
    localStorage.setItem(
      'lifelink_auth_user',
      JSON.stringify({
        id: 'hosp-1',
        name: 'Mercy General Hospital',
        email: 'contact@mercygeneral.org',
        role: 'HOSPITAL',
        approvalStatus: 'APPROVED',
        facilityId: 'fac-1',
      })
    );

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Add Blood Unit/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Add Blood Unit/i }));

    expect(screen.getByText('Add Blood Unit Batch')).toBeInTheDocument();
    expect(screen.getByLabelText(/Healthcare Facility/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /ABO \/ Rh Blood Group/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Blood Component/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Add Blood Unit Batch')).not.toBeInTheDocument();
  });

  it('opens Batch Inspection details modal when clicking Inspect on a batch row', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /Inspect batch/i }).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole('button', { name: /Inspect batch/i })[0]);

    expect(screen.getByText('Cold-Chain Protocol:')).toBeInTheDocument();
    expect(screen.getByText('Ready for dispatch')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
});
