import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { AppNavbar } from './components/common/AppNavbar';
import { UserDashboardPage } from './pages/user/UserDashboardPage';
import { BloodSearchPage } from './pages/user/BloodSearchPage';
import { MedicineSearchPage } from './pages/user/MedicineSearchPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminRequestsPage } from './pages/admin/AdminRequestsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { apiClient } from './api/client';

describe('LifeLink Role-Based Frontend Application Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('shows the public home page at the root URL', async () => {
    window.history.pushState({}, '', '/');
    await act(async () => {
      render(<App />);
    });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Be the link that saves a life.');
  });

  it('redirects unauthenticated dashboard navigation to the Login page', async () => {
    window.history.pushState({}, '', '/dashboard');
    await act(async () => {
      render(<App />);
    });
    expect(screen.getByText('Sign In to LifeLink')).toBeInTheDocument();
  });

  it('renders User navigation without any inventory links', async () => {
    localStorage.setItem(
      'lifelink_auth_user',
      JSON.stringify({
        id: 'user-1',
        name: 'Jane Citizen',
        email: 'jane@example.com',
        role: 'USER',
      })
    );

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/dashboard']}>
            <AppNavbar />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    expect(screen.getByText('Search Blood')).toBeInTheDocument();
    expect(screen.getByText('Search Medicines')).toBeInTheDocument();
    expect(screen.getByText('Raise Request')).toBeInTheDocument();
    expect(screen.getByText('My Requests')).toBeInTheDocument();
    expect(screen.getByText('My Account')).toBeInTheDocument();
    expect(screen.queryByText('Blood Inventory')).not.toBeInTheDocument();
    expect(screen.queryByText('Medicine Inventory')).not.toBeInTheDocument();
  });

  it('renders UserDashboardPage empty state when no requests exist', async () => {
    vi.spyOn(apiClient, 'listRequests').mockResolvedValueOnce({
      data: [],
      pagination: { total: 0, page: 1, totalPages: 1 },
    });

    localStorage.setItem(
      'lifelink_auth_user',
      JSON.stringify({
        id: 'user-1',
        name: 'Jane Citizen',
        fullName: 'Jane Citizen',
        email: 'jane@example.com',
        role: 'USER',
      })
    );

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/dashboard']}>
            <UserDashboardPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    expect(screen.getByText(/Welcome back, Jane Citizen/i)).toBeInTheDocument();
    expect(screen.getByText(/You have not submitted any blood or medicine requests yet/i)).toBeInTheDocument();
  });

  it('renders BloodSearchPage and MedicineSearchPage cleanly', async () => {
    vi.spyOn(apiClient, 'listBloodComponents').mockResolvedValueOnce([
      { id: 'comp-1', code: 'PRBC', name: 'Packed Red Blood Cells', defaultShelfLifeDays: 42, storageTempCelsius: '2-6C' },
    ]);
    vi.spyOn(apiClient, 'listMedicines').mockResolvedValueOnce([
      { id: 'med-1', name: 'Paracetamol', genericName: 'Acetaminophen', dosageForm: 'TABLET', strength: '500mg' },
    ]);

    localStorage.setItem(
      'lifelink_auth_user',
      JSON.stringify({ id: 'user-1', name: 'Jane', email: 'jane@example.com', role: 'USER' })
    );

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/availability/blood']}>
            <BloodSearchPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });
    expect(screen.getByText('Blood Availability Search')).toBeInTheDocument();

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/availability/medicine']}>
            <MedicineSearchPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });
    expect(screen.getByText('Essential Medicine Availability Search')).toBeInTheDocument();
  });

  it('renders AdminUsersPage, AdminRequestsPage, and AdminSettingsPage with live API data', async () => {
    vi.spyOn(apiClient, 'listUsers').mockResolvedValueOnce({
      data: [{ id: 'u1', fullName: 'Test User', email: 'u1@test.org', phone: '1234567', role: 'USER', status: 'ACTIVE', createdAt: new Date().toISOString() }],
      total: 1,
    });
    vi.spyOn(apiClient, 'listAllAdminRequests').mockResolvedValueOnce({
      data: [],
      pagination: { total: 0, page: 1, totalPages: 1 },
    });

    localStorage.setItem(
      'lifelink_auth_user',
      JSON.stringify({ id: 'admin-1', name: 'Admin', fullName: 'Admin', email: 'bikjha2007@gmail.com', role: 'ADMIN' })
    );

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/admin/users']}>
            <AdminUsersPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });
    expect(screen.getByText('User Management')).toBeInTheDocument();
    expect(screen.getByText('Test User')).toBeInTheDocument();

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/admin/requests']}>
            <AdminRequestsPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });
    expect(screen.getByText('All Platform Requests')).toBeInTheDocument();

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/admin/settings']}>
            <AdminSettingsPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });
    expect(screen.getByText('Administrator Account Settings')).toBeInTheDocument();
  });
});
