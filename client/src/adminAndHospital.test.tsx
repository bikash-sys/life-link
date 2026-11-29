import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { LoginPage } from './pages/LoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthProvider } from './context/AuthContext';
import { apiClient } from './api/client';

describe('Admin Account & Hospital Approval Frontend System', () => {
  it('renders role selector tabs for General User, Hospital Facility, and Platform Admin', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    expect(screen.getByRole('button', { name: /General User/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hospital Facility/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Platform Admin/i })).toBeInTheDocument();
  });

  it('switches to Platform Admin and displays administrator guidance', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    const adminTab = screen.getByRole('button', { name: /Platform Admin/i });
    fireEvent.click(adminTab);

    expect(screen.getByText(/Administrator Sign In|Sign In to Platform/i)).toBeInTheDocument();
    expect(screen.getByText(/Restricted access for system administrators/i)).toBeInTheDocument();
  });

  it('toggles hospital registration mode and renders healthcare facility fields', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    // Ensure Hospital tab
    fireEvent.click(screen.getByRole('button', { name: /Hospital Facility/i }));

    // Click register mode toggle
    const toggleBtn = screen.getByRole('button', { name: /Need an account\? Register/i });
    fireEvent.click(toggleBtn);

    expect(screen.getByLabelText(/Hospital \/ Institution Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Authorized Contact Person/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Contact Phone Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Physical Facility Address/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit Hospital Application/i })).toBeInTheDocument();
  });

  it('renders dedicated Hospital Pending Approval screen when pending error occurs', async () => {
    vi.spyOn(apiClient, 'login').mockRejectedValueOnce(
      new Error('Your hospital registration is pending admin approval.')
    );

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Access Dashboard/i }));

    await screen.findByText('Registration Pending Approval');
    expect(screen.getByText(/Your hospital registration is pending admin approval\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Back to Sign In/i })).toBeInTheDocument();
  });

  it('renders dedicated Hospital Registration Rejected screen when rejected error occurs', async () => {
    vi.spyOn(apiClient, 'login').mockRejectedValueOnce(
      new Error('Your hospital account registration was rejected. Please contact administrator.')
    );

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Access Dashboard/i }));

    await screen.findByText('Hospital Registration Rejected');
    expect(screen.getByText(/Your hospital account registration was rejected\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Back to Sign In/i })).toBeInTheDocument();
  });

  it('AdminDashboardPage denies access when user is not an authenticated ADMIN', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/admin']}>
            <AdminDashboardPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    expect(screen.getByText('Administrator Access Required')).toBeInTheDocument();
    expect(screen.getByText(/strictly restricted to verified system administrators/i)).toBeInTheDocument();
  });

  it('AdminDashboardPage renders applications queue, filters, and action modals for ADMIN user', async () => {
    const mockHospitals = [
      {
        id: 'hosp-1',
        email: 'mercy@example.org',
        fullName: 'Mercy Hospital',
        phone: '+1-555-4433',
        role: 'HOSPITAL' as const,
        facilityId: null,
        hospitalName: 'Mercy Hospital',
        contactPerson: 'Dr. Sarah Connor',
        address: '500 Medical Way',
        approvalStatus: 'PENDING' as const,
        createdAt: new Date().toISOString(),
      },
    ];

    vi.spyOn(apiClient, 'listHospitalApplications').mockResolvedValueOnce(mockHospitals);

    // Mock authenticated admin user in localStorage
    localStorage.setItem(
      'lifelink_auth_user',
      JSON.stringify({
        id: 'admin-1',
        name: 'System Administrator',
        email: 'admin@lifelink.org',
        role: 'ADMIN',
        facilityName: 'Platform Central',
        facilityCity: 'Metropolis',
      })
    );

    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/admin']}>
            <AdminDashboardPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    expect(screen.getByText('Institutional Compliance & Hospital Approvals')).toBeInTheDocument();
    expect(screen.getByText('Mercy Hospital')).toBeInTheDocument();
    expect(screen.getByText('Dr. Sarah Connor')).toBeInTheDocument();
    expect(screen.getByText('PENDING REVIEW')).toBeInTheDocument();

    // Verify confirmation modal opens when clicking Approve
    const approveBtn = screen.getByRole('button', { name: /^Approve$/i });
    fireEvent.click(approveBtn);

    expect(screen.getByText('Confirm Hospital Authorization')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Confirm Approval/i })).toBeInTheDocument();

    // Dismiss modal
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    // Verify confirmation modal opens when clicking Reject
    const rejectBtn = screen.getByRole('button', { name: /^Reject$/i });
    fireEvent.click(rejectBtn);

    expect(screen.getByText('Reject Hospital Application')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Confirm Rejection/i })).toBeInTheDocument();

    localStorage.removeItem('lifelink_auth_user');
  });
});
