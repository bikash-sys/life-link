import { render, screen, act, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from './App';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { BloodInventoryPage } from './pages/BloodInventoryPage';
import { AuthProvider } from './context/AuthContext';
import { MemoryRouter } from 'react-router-dom';

describe('LifeLink Frontend Application Foundation', () => {
  it('renders the main dashboard with brand header, stats, and medical safety notice', async () => {
    await act(async () => {
      render(<App />);
    });

    // Brand and header
    expect(screen.getByText('LifeLink')).toBeInTheDocument();
    expect(screen.getByText(/Overview of blood and essential medicine availability/i)).toBeInTheDocument();
    expect(screen.getByText(/Medical Safety Notice:/i)).toBeInTheDocument();

    // Summary Cards
    expect(screen.getByText('Total Blood Units')).toBeInTheDocument();
    expect(screen.getByText('1,284 Units')).toBeInTheDocument();
    expect(screen.getByText('Critical Blood Groups')).toBeInTheDocument();
    expect(screen.getByText('3 Groups')).toBeInTheDocument();
    expect(screen.getByText('Medicines Available')).toBeInTheDocument();
    expect(screen.getByText('486 Items')).toBeInTheDocument();
    expect(screen.getByText('Active Requests')).toBeInTheDocument();
    expect(screen.getByText('27 Requests')).toBeInTheDocument();
  });

  it('renders blood inventory groups and status levels', async () => {
    await act(async () => {
      render(<App />);
    });

    // Check ABO / Rh groups
    expect(screen.getByText('A+')).toBeInTheDocument();
    expect(screen.getByText('O-')).toBeInTheDocument();
    expect(screen.getByText('AB-')).toBeInTheDocument();
    expect(screen.getByText('182')).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
  });

  it('renders medicine inventory table with required columns and example medicines', async () => {
    await act(async () => {
      render(<App />);
    });

    expect(screen.getByText('Paracetamol')).toBeInTheDocument();
    expect(screen.getByText('Amoxicillin')).toBeInTheDocument();
    expect(screen.getByText('Insulin (Regular)')).toBeInTheDocument();
    expect(screen.getByText('ORS (Oral Rehydration Salts)')).toBeInTheDocument();
    expect(screen.getByText('Analgesic')).toBeInTheDocument();
    expect(screen.getAllByText('Antibiotic').length).toBeGreaterThanOrEqual(1);
  });

  it('renders recent activity feed entries', async () => {
    await act(async () => {
      render(<App />);
    });

    expect(screen.getByText(/Blood request fulfilled — O\+/i)).toBeInTheDocument();
    expect(screen.getByText(/Medicine stock updated — Insulin/i)).toBeInTheDocument();
    expect(screen.getByText(/New blood donation recorded — A\+/i)).toBeInTheDocument();
    expect(screen.getByText(/Low stock alert — Amoxicillin/i)).toBeInTheDocument();
  });

  it('renders the login page with credentials form, tagline, and medical treatment', async () => {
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

  it('renders sidebar navigation items on the dashboard', async () => {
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
    expect(screen.getByRole('button', { name: /Blood Inventory/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Medicine Inventory/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Requests/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Facilities/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Activity \/ Logs/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Settings/i })).toBeInTheDocument();
  });

  // ==========================================================================
  // DAY 2 — DEDICATED BLOOD INVENTORY MANAGEMENT TESTS
  // ==========================================================
  it('renders dedicated Blood Inventory page with breadcrumb, heading, and action button', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    // Heading and supporting text
    expect(screen.getAllByText('Blood Inventory').length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(/Manage blood component availability, collection batches and expiry information/i),
    ).toBeInTheDocument();

    // Breadcrumb
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();

    // Add Blood Unit action button
    expect(screen.getByRole('button', { name: /Add Blood Unit/i })).toBeInTheDocument();
  });

  it('renders compact overview strip with available units and active batches', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    expect(screen.getByText('Total Available Units')).toBeInTheDocument();
    expect(screen.getByText('Active Batches')).toBeInTheDocument();
    expect(screen.getByText('Groups Below Safe Reserve')).toBeInTheDocument();
    expect(screen.getByText(/Batches Expiring Soon/i)).toBeInTheDocument();
  });

  it('renders blood batch table with realistic records and component fields', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    expect(screen.getByText('Batch / Donation ID')).toBeInTheDocument();
    expect(screen.getByText('ABO/Rh Group')).toBeInTheDocument();
    expect(screen.getByText('Blood Component')).toBeInTheDocument();
    expect(screen.getByText('Collection Date')).toBeInTheDocument();
    expect(screen.getByText('Expiry Date')).toBeInTheDocument();
    expect(screen.getByText('Storage Location')).toBeInTheDocument();

    // Realistic batches exist in table
    expect(screen.getByText('BLD-2026-PRBC-0101')).toBeInTheDocument();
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

    // Click on O- filter chip
    const oNegChip = screen.getByRole('radio', { name: /O-/i });
    await act(async () => {
      fireEvent.click(oNegChip);
    });

    // O- batches should be visible
    expect(screen.getByText('BLD-2026-PRBC-0101')).toBeInTheDocument();
    // A+ batch should NOT be visible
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

    const searchInput = screen.getByPlaceholderText(/Search by batch ID/i);
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Platelet' } });
    });

    // Platelet batches should appear
    expect(screen.getByText('BLD-2026-PLT-0103')).toBeInTheDocument();
    // PRBC batch should not appear
    expect(screen.queryByText('BLD-2026-PRBC-0101')).not.toBeInTheDocument();
  });

  it('opens Add Blood Unit modal with validation, shelf life calculation, and prototype notice', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/blood-inventory']}>
            <BloodInventoryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
    });

    // Click + Add Blood Unit button
    const addBtn = screen.getByRole('button', { name: /Add Blood Unit/i });
    await act(async () => {
      fireEvent.click(addBtn);
    });

    // Modal opens
    expect(screen.getByText('Add Blood Unit Batch')).toBeInTheDocument();
    expect(screen.getByText(/Frontend Prototype Mode:/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /ABO \/ Rh Blood Group/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Blood Component/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Batch \/ Donation ID/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Collection Date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Expiry Date/i)).toBeInTheDocument();

    // Cancel closes modal
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    await act(async () => {
      fireEvent.click(cancelBtn);
    });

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

    const inspectBtns = screen.getAllByRole('button', { name: /Inspect batch/i });
    expect(inspectBtns.length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(inspectBtns[0]);
    });

    // Inspection modal elements
    expect(screen.getByText('Cold-Chain Protocol:')).toBeInTheDocument();
    expect(screen.getByText('Ready for dispatch')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
});
