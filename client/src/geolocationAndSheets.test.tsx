import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BloodSearchPage } from './pages/user/BloodSearchPage';
import { RegisterPage } from './pages/RegisterPage';
import { RequestForm } from './components/RequestForm';
import { AuthProvider } from './context/AuthContext';
import { apiClient } from './api/client';

describe('Frontend Geolocation & Google Sheets UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('BloodSearchPage allows searching even if geolocation is denied and renders distance / fallback cleanly', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (_success: any, error: any) => {
          error({ code: 1, PERMISSION_DENIED: 1, message: 'User denied' });
        },
      },
    });

    vi.spyOn(apiClient, 'listBloodComponents').mockResolvedValue([
      { id: 'comp-1', code: 'PRBC', name: 'Packed Red Blood Cells', defaultShelfLifeDays: 42, storageTempCelsius: '2-6C' },
    ]);

    vi.spyOn(apiClient, 'checkBloodAvailability').mockResolvedValue({
      recipientBloodGroup: 'O+',
      componentCode: 'PRBC',
      compatibleDonorGroups: ['O+', 'O-'],
      requestedQuantity: 1,
      lastUpdated: new Date().toISOString(),
      matches: [
        {
          facilityId: 'fac-1',
          facilityName: 'Nearest Test Hospital',
          address: '123 Main St',
          city: 'Kathmandu',
          state: 'Bagmati',
          isVerified: true,
          distanceKm: 2.4,
          totalAvailableUnits: 6,
          availabilityStatus: 'AVAILABLE',
          lastUpdated: new Date().toISOString(),
          isStale: false,
        },
        {
          facilityId: 'fac-2',
          facilityName: 'No Coords Hospital',
          address: '456 Side St',
          city: 'Lalitpur',
          state: 'Bagmati',
          isVerified: true,
          distanceKm: null,
          totalAvailableUnits: 3,
          availabilityStatus: 'AVAILABLE',
          lastUpdated: new Date().toISOString(),
          isStale: true,
        },
      ],
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <BloodSearchPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const searchBtn = await screen.findByRole('button', { name: /check availability/i });
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(screen.getByText('Nearest Test Hospital')).toBeInTheDocument();
      expect(screen.getByText('2.4 km away')).toBeInTheDocument();
      expect(screen.getByText('Distance unavailable')).toBeInTheDocument();
      expect(screen.getByText(/sync delayed/i)).toBeInTheDocument();
    });
  });

  it('RegisterPage renders Open LifeLink Inventory Template link, copy instructions, and zero CSV downloads for Hospital registration', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const hospBtn = screen.getByRole('button', { name: /hospital/i });
    fireEvent.click(hospBtn);

    const tplLink = await screen.findByRole('link', { name: /Open LifeLink Inventory Template/i });
    expect(tplLink).toHaveAttribute(
      'href',
      'https://docs.google.com/spreadsheets/d/1UzWpYBSBxNCD16chVBtzS-MJ5KFtQ8XJ7-MRrAu0PiE/edit?usp=sharing'
    );
    expect(screen.queryByText(/Download Blood CSV/i)).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(/YOUR_COPIED_SHEET_ID/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Latitude/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Longitude/i)).toBeInTheDocument();
  });

  it('RequestForm renders LOCAL REQUEST and NATIONWIDE REQUEST scope options with clear descriptions', async () => {
    vi.spyOn(apiClient, 'listFacilities').mockResolvedValue([]);
    vi.spyOn(apiClient, 'listBloodComponents').mockResolvedValue([]);
    vi.spyOn(apiClient, 'listMedicines').mockResolvedValue([]);

    render(
      <MemoryRouter>
        <AuthProvider>
          <RequestForm onCreated={() => {}} />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('LOCAL REQUEST')).toBeInTheDocument();
    expect(screen.getByText(/Your request will be visible only to hospitals in your city\./i)).toBeInTheDocument();
    expect(screen.getByText('NATIONWIDE REQUEST')).toBeInTheDocument();
    expect(screen.getByText(/Your request will be visible to hospitals across India\./i)).toBeInTheDocument();
  });
});
