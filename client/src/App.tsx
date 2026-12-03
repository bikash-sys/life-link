import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { HospitalDashboardPage } from './pages/HospitalDashboardPage';
import { BloodInventoryPage } from './pages/BloodInventoryPage';
import { MedicineInventoryPage } from './pages/MedicineInventoryPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminRequestsPage } from './pages/admin/AdminRequestsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { UserDashboardPage } from './pages/user/UserDashboardPage';
import { BloodSearchPage } from './pages/user/BloodSearchPage';
import { MedicineSearchPage } from './pages/user/MedicineSearchPage';
import { RequestCreatePage } from './pages/user/RequestCreatePage';
import { MyRequestsPage } from './pages/user/MyRequestsPage';
import { UserProfilePage } from './pages/user/UserProfilePage';

// Protected Route for Authenticated Users
const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role === 'HOSPITAL' && user.approvalStatus && user.approvalStatus !== 'APPROVED') {
    return <Navigate to="/login" replace />;
  }
  return children;
};

// Protected Route for Admin only
const RequireAdmin: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

// Protected Route for Approved Hospital, Facility Staff, or Admin (Strictly blocks normal USER)
const RequireInventoryAccess: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role === 'USER') {
    return <Navigate to="/dashboard" replace />;
  }
  if (user.role === 'HOSPITAL' && user.approvalStatus && user.approvalStatus !== 'APPROVED') {
    return <Navigate to="/login" replace />;
  }
  return children;
};

// Smart Dashboard Dispatcher
const DashboardDispatcher: React.FC = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user.role === 'HOSPITAL') return <Navigate to="/hospital" replace />;
  if (user.role === 'FACILITY_STAFF') return <DashboardPage />;
  return <UserDashboardPage />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Admin Dedicated Routes */}
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminDashboardPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RequireAdmin>
                <AdminUsersPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/requests"
            element={
              <RequireAdmin>
                <AdminRequestsPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <RequireAdmin>
                <AdminSettingsPage />
              </RequireAdmin>
            }
          />

          {/* Hospital & Inventory Routes (Strictly Blocked for Normal USER) */}
          <Route
            path="/hospital"
            element={
              <RequireInventoryAccess>
                <HospitalDashboardPage />
              </RequireInventoryAccess>
            }
          />
          <Route
            path="/blood-inventory"
            element={
              <RequireInventoryAccess>
                <BloodInventoryPage />
              </RequireInventoryAccess>
            }
          />
          <Route
            path="/medicine-inventory"
            element={
              <RequireInventoryAccess>
                <MedicineInventoryPage />
              </RequireInventoryAccess>
            }
          />

          {/* Citizen / Normal User Dedicated Routes */}
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <DashboardDispatcher />
              </RequireAuth>
            }
          />
          <Route
            path="/availability/blood"
            element={
              <RequireAuth>
                <BloodSearchPage />
              </RequireAuth>
            }
          />
          <Route
            path="/availability/medicine"
            element={
              <RequireAuth>
                <MedicineSearchPage />
              </RequireAuth>
            }
          />
          <Route
            path="/requests/new"
            element={
              <RequireAuth>
                <RequestCreatePage />
              </RequireAuth>
            }
          />
          <Route
            path="/my-requests"
            element={
              <RequireAuth>
                <MyRequestsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireAuth>
                <UserProfilePage />
              </RequireAuth>
            }
          />

          {/* Root & Catch-all */}
          <Route path="/" element={<HomePage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
