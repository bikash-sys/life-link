import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AuthProvider } from './context/AuthContext';
import { apiClient } from './api/client';

describe('Unified Authentication, Registration & Hospital Approval System', () => {
  it('renders single unified LoginPage with empty email/password and zero demo credentials', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    const emailInput = screen.getByLabelText(/Email Address/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/^Password$/i) as HTMLInputElement;
    expect(emailInput.value).toBe('');
    expect(passwordInput.value).toBe('');
    expect(screen.queryByText(/Demo/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Platform Admin/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Register/i })).toBeInTheDocument();
  });

  it('renders single RegisterPage with Normal User and Hospital selector and validates password match', async () => {
    await act(async () => {
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={['/register']}>
            <RegisterPage />
          </MemoryRouter>
        </AuthProvider>
      );
    });

    expect(screen.getByText('Register as')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Normal User/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hospital/i })).toBeInTheDocument();

    // Switch to Hospital registration
    fireEvent.click(screen.getByRole('button', { name: /^Hospital$/i }));
    expect(screen.getByLabelText(/Hospital \/ Facility Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Contact Person's Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Facility Address/i)).toBeInTheDocument();

    // Test password mismatch validation
    fireEvent.change(screen.getByLabelText(/Hospital \/ Facility Name/i), { target: { value: 'City Hospital' } });
    fireEvent.change(screen.getByLabelText(/Contact Person's Name/i), { target: { value: 'Dr. Jane' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'city@hospital.org' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '+91-9811111111' } });
    fireEvent.change(screen.getByLabelText(/Facility Address/i), { target: { value: '123 Medical Rd' } });
    fireEvent.change(screen.getByLabelText(/^City$/i), { target: { value: 'Mumbai' } });
    fireEvent.change(screen.getByLabelText(/^State$/i), { target: { value: 'MH' } });
    fireEvent.change(screen.getByLabelText(/Postal Code/i), { target: { value: '400001' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'StrongPass1' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Different1' } });

    fireEvent.click(screen.getByRole('button', { name: /Submit Hospital Registration/i }));
    expect(await screen.findByText(/Password and confirm password do not match/i)).toBeInTheDocument();
  });

  it('renders Hospital Pending Approval screen when pending error occurs during login', async () => {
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

    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'pending@hosp.org' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'Pass1234!' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await screen.findByText('Application Pending Approval');
    expect(screen.getByRole('button', { name: /Back to Login/i })).toBeInTheDocument();
  });

  it('renders Hospital Rejection screen when rejected error occurs during login', async () => {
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

    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'rejected@hosp.org' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'Pass1234!' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await screen.findByText('Registration Not Approved');
    expect(screen.getByRole('button', { name: /Back to Login/i })).toBeInTheDocument();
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
