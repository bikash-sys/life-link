import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { BloodInventoryPage } from './pages/BloodInventoryPage';
import { MedicineInventoryPage } from './pages/MedicineInventoryPage';
import { RequestsPage } from './pages/RequestsPage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/blood-inventory" element={<BloodInventoryPage />} />
          <Route path="/medicine-inventory" element={<MedicineInventoryPage />} />
          <Route path="/requests" element={<RequestsPage />} />
          <Route path="/facilities" element={<FacilitiesPage />} />
          <Route path="/activity" element={<ActivityLogsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
