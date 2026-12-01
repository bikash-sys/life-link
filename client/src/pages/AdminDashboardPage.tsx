import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  LogOut,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import { HospitalApplication, HospitalApprovalStatus, AdminStats } from '../types/api';
import { AdminMetrics } from '../components/admin/AdminMetrics';
import { HospitalTable } from '../components/admin/HospitalTable';
import { ApprovalConfirmModal } from '../components/admin/ApprovalConfirmModal';

export const AdminDashboardPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [hospitals, setHospitals] = useState<HospitalApplication[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [filterStatus, setFilterStatus] = useState<HospitalApprovalStatus | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal State for Confirmations
  const [pendingAction, setPendingAction] = useState<{
    type: 'APPROVE' | 'REJECT';
    hospital: HospitalApplication;
  } | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  const fetchHospitals = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const statusParam = filterStatus === 'ALL' ? undefined : filterStatus;
      const hospitalList = await apiClient.listHospitalApplications(statusParam, searchQuery);
      setHospitals(hospitalList);
      try {
        const statsData = await apiClient.getAdminStats();
        if (statsData) {
          setStats(statsData);
        }
      } catch {
        // Non-critical stats endpoint fallback
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load hospital applications';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  }, [filterStatus, searchQuery]);

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      void fetchHospitals();
    }
  }, [user, fetchHospitals]);

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="admin-access-denied-wrapper">
        <div className="access-denied-card">
          <div className="denied-icon-wrap">
            <AlertTriangle size={44} className="text-red" />
          </div>
          <h2 className="denied-heading">Administrator Access Required</h2>
          <p className="denied-body-text">
            This portal is strictly restricted to verified system administrators. Please sign in with administrator credentials.
          </p>
          <button
            type="button"
            className="btn-primary-action"
            onClick={() => navigate('/login')}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            Go to Admin Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    setActionLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const name = pendingAction.hospital.hospitalName || pendingAction.hospital.fullName;

    try {
      if (pendingAction.type === 'APPROVE') {
        await apiClient.approveHospital(pendingAction.hospital.id);
        setSuccessMsg(`Successfully approved "${name}". The hospital account can now access the network.`);
      } else {
        await apiClient.rejectHospital(pendingAction.hospital.id, rejectionReasonInput.trim() || undefined);
        setSuccessMsg(`Application for "${name}" has been rejected.`);
      }
      setPendingAction(null);
      setRejectionReasonInput('');
      await fetchHospitals();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Action failed to process';
      setErrorMsg(message);
    } finally {
      setActionLoading(false);
    }
  };

  const pendingCount = stats ? stats.pendingHospitals : hospitals.filter((h) => h.approvalStatus === 'PENDING').length;
  const approvedCount = stats ? stats.approvedHospitals : hospitals.filter((h) => h.approvalStatus === 'APPROVED').length;
  const rejectedCount = stats ? stats.rejectedHospitals : hospitals.filter((h) => h.approvalStatus === 'REJECTED').length;
  const totalCount = stats ? stats.totalHospitals : hospitals.length;
  const totalUsers = stats ? stats.totalUsers : undefined;

  return (
    <div className="admin-console-page">
      {/* Top Clinical Admin Navigation Bar */}
      <header className="admin-console-header">
        <div className="admin-brand-left">
          <div className="admin-brand-icon-box">
            <ShieldCheck size={22} color="#ffffff" />
          </div>
          <div>
            <div className="admin-title-row">
              <span className="brand-logo-text">LifeLink</span>
              <span className="admin-role-badge">ADMIN CONSOLE</span>
            </div>
            <p className="admin-subtitle-text">Institutional Compliance & Hospital Approvals</p>
          </div>
        </div>

        <div className="admin-header-right">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="btn-secondary btn-sm"
          >
            <span>Network Overview</span>
          </button>
          <div className="admin-profile-snippet">
            <span className="admin-user-name">{user.name}</span>
            <span className="admin-user-email">{user.email}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="btn-admin-signout"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Admin Console Container */}
      <main className="admin-console-main">
        {/* Metric Overview Row */}
        <AdminMetrics
          pendingCount={pendingCount}
          approvedCount={approvedCount}
          rejectedCount={rejectedCount}
          totalHospitals={totalCount}
          totalUsers={totalUsers}
        />

        {/* Feedback Alert Banners */}
        {successMsg && (
          <div className="admin-alert-banner alert-success" role="status">
            <CheckCircle2 size={18} className="flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="admin-alert-banner alert-danger" role="alert">
            <AlertTriangle size={18} className="flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Filter Controls & Live Search Strip */}
        <div className="admin-filter-bar">
          <div className="status-tab-group" role="tablist" aria-label="Hospital Status Filters">
            <button
              type="button"
              role="tab"
              aria-selected={filterStatus === 'ALL'}
              onClick={() => setFilterStatus('ALL')}
              className={`status-tab-btn ${filterStatus === 'ALL' ? 'active-tab' : ''}`}
            >
              All Applications
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterStatus === 'PENDING'}
              onClick={() => setFilterStatus('PENDING')}
              className={`status-tab-btn pending-tab ${filterStatus === 'PENDING' ? 'active-tab' : ''}`}
            >
              Pending Reviews ({pendingCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterStatus === 'APPROVED'}
              onClick={() => setFilterStatus('APPROVED')}
              className={`status-tab-btn approved-tab ${filterStatus === 'APPROVED' ? 'active-tab' : ''}`}
            >
              Approved
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterStatus === 'REJECTED'}
              onClick={() => setFilterStatus('REJECTED')}
              className={`status-tab-btn rejected-tab ${filterStatus === 'REJECTED' ? 'active-tab' : ''}`}
            >
              Rejected
            </button>
          </div>

          <div className="admin-search-wrapper">
            <div className="input-with-icon">
              <Search size={15} className="search-field-icon" />
              <input
                type="text"
                placeholder="Search hospital name, official, email, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="admin-search-input"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="search-clear-btn"
                  aria-label="Clear search query"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={fetchHospitals}
              disabled={loading}
              className="btn-refresh-queue"
              title="Refresh Queue"
            >
              <RefreshCw size={14} className={loading ? 'spin-icon' : ''} />
              <span>Refresh Queue</span>
            </button>
          </div>
        </div>

        {/* Hospital Review Applications Data Table */}
        <div className="admin-table-card">
          <HospitalTable
            hospitals={hospitals}
            loading={loading}
            onApprove={(hospital) => setPendingAction({ type: 'APPROVE', hospital })}
            onReject={(hospital) => setPendingAction({ type: 'REJECT', hospital })}
          />
        </div>
      </main>

      {/* Confirmation Dialog Modal */}
      <ApprovalConfirmModal
        action={pendingAction}
        rejectionReason={rejectionReasonInput}
        onReasonChange={setRejectionReasonInput}
        isLoading={actionLoading}
        onConfirm={handleConfirmAction}
        onCancel={() => {
          setPendingAction(null);
          setRejectionReasonInput('');
        }}
      />
    </div>
  );
};
