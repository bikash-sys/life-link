import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Building2,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  LogOut,
  Mail,
  Phone,
  MapPin,
  UserCheck,
  Search,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import { HospitalApplication, HospitalApprovalStatus, AdminStats } from '../types/api';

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

  const fetchHospitals = async () => {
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
        // Stats are non-critical if endpoint not mocked
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load hospital applications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      void fetchHospitals();
    }
  }, [user, filterStatus]);

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="app-container" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
        <div style={{ maxWidth: '500px', margin: '0 auto', background: '#ffffff', padding: '2.5rem', borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
          <AlertTriangle size={48} color="#e11d48" style={{ marginBottom: '1rem' }} />
          <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>Administrator Access Required</h2>
          <p style={{ fontSize: '0.9rem', color: '#64748b', marginBottom: '1.5rem' }}>
            This portal is strictly restricted to verified system administrators. Please sign in with administrator credentials.
          </p>
          <button
            className="btn-primary"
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

    try {
      if (pendingAction.type === 'APPROVE') {
        await apiClient.approveHospital(pendingAction.hospital.id);
        setSuccessMsg(`Successfully approved "${pendingAction.hospital.hospitalName || pendingAction.hospital.fullName}". The hospital account can now access the network.`);
      } else {
        await apiClient.rejectHospital(pendingAction.hospital.id, rejectionReasonInput.trim() || undefined);
        setSuccessMsg(`Application for "${pendingAction.hospital.hospitalName || pendingAction.hospital.fullName}" has been rejected.`);
      }
      setPendingAction(null);
      setRejectionReasonInput('');
      await fetchHospitals();
    } catch (err: any) {
      setErrorMsg(err.message || 'Action failed to process');
    } finally {
      setActionLoading(false);
    }
  };

  const pendingCount = stats ? stats.pendingHospitals : hospitals.filter((h) => h.approvalStatus === 'PENDING').length;
  const approvedCount = stats ? stats.approvedHospitals : hospitals.filter((h) => h.approvalStatus === 'APPROVED').length;
  const rejectedCount = stats ? stats.rejectedHospitals : hospitals.filter((h) => h.approvalStatus === 'REJECTED').length;
  const totalCount = stats ? stats.totalHospitals : hospitals.length;
  const totalUsers = stats ? stats.totalUsers : 0;

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', color: '#0f172a' }}>
      {/* Top Navigation Bar */}
      <header style={{ background: '#0f172a', color: '#ffffff', padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{ background: '#2563eb', padding: '0.5rem', borderRadius: '6px', display: 'flex' }}>
            <ShieldCheck size={22} color="#ffffff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.02em' }}>LifeLink</span>
              <span style={{ background: 'rgba(59, 130, 246, 0.2)', border: '1px solid #3b82f6', color: '#93c5fd', fontSize: '0.7rem', fontWeight: 700, padding: '0.1rem 0.5rem', borderRadius: '4px' }}>
                ADMIN CONSOLE
              </span>
            </div>
            <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: 0 }}>Institutional Compliance & Hospital Approvals</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ textAlign: 'right' }}>
            <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600 }}>{user.name}</span>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{user.email}</span>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: '#334155', color: '#f8fafc', border: 'none', padding: '0.5rem 0.85rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer' }}
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1.5rem' }}>
        {/* Metric Cards Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.75rem' }}>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              <span>Registered Users</span>
              <Users size={18} color="#0284c7" />
            </div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0284c7' }}>{totalUsers}</div>
            <p style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.25rem' }}>Citizens, donors, & patients</p>
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              <span>Pending Reviews</span>
              <Clock size={18} color="#d97706" />
            </div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#d97706' }}>{pendingCount}</div>
            <p style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.25rem' }}>Awaiting administrator authorization</p>
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              <span>Approved Hospitals</span>
              <CheckCircle2 size={18} color="#16a34a" />
            </div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#16a34a' }}>{approvedCount}</div>
            <p style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.25rem' }}>Active network participants</p>
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              <span>Rejected Applications</span>
              <XCircle size={18} color="#dc2626" />
            </div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#dc2626' }}>{rejectedCount}</div>
            <p style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.25rem' }}>Blocked or non-compliant</p>
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              <span>Total Hospitals</span>
              <Building2 size={18} color="#2563eb" />
            </div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a' }}>{totalCount}</div>
            <p style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: '0.25rem' }}>Lifetime registered institutions</p>
          </div>
        </div>

        {/* Feedback Alerts */}
        {successMsg && (
          <div style={{ background: '#dcfce7', border: '1px solid #86efac', color: '#166534', padding: '0.85rem 1.25rem', borderRadius: '6px', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
            <CheckCircle2 size={18} />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', color: '#991b1b', padding: '0.85rem 1.25rem', borderRadius: '6px', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
            <AlertTriangle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Action Bar and Filters */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => setFilterStatus('ALL')}
              style={{
                padding: '0.45rem 0.9rem',
                fontSize: '0.82rem',
                fontWeight: 600,
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: filterStatus === 'ALL' ? '#0f172a' : '#ffffff',
                color: filterStatus === 'ALL' ? '#ffffff' : '#334155',
                cursor: 'pointer',
              }}
            >
              All Applications
            </button>
            <button
              onClick={() => setFilterStatus('PENDING')}
              style={{
                padding: '0.45rem 0.9rem',
                fontSize: '0.82rem',
                fontWeight: 600,
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: filterStatus === 'PENDING' ? '#d97706' : '#ffffff',
                color: filterStatus === 'PENDING' ? '#ffffff' : '#334155',
                cursor: 'pointer',
              }}
            >
              Pending Reviews ({pendingCount})
            </button>
            <button
              onClick={() => setFilterStatus('APPROVED')}
              style={{
                padding: '0.45rem 0.9rem',
                fontSize: '0.82rem',
                fontWeight: 600,
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: filterStatus === 'APPROVED' ? '#16a34a' : '#ffffff',
                color: filterStatus === 'APPROVED' ? '#ffffff' : '#334155',
                cursor: 'pointer',
              }}
            >
              Approved
            </button>
            <button
              onClick={() => setFilterStatus('REJECTED')}
              style={{
                padding: '0.45rem 0.9rem',
                fontSize: '0.82rem',
                fontWeight: 600,
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: filterStatus === 'REJECTED' ? '#dc2626' : '#ffffff',
                color: filterStatus === 'REJECTED' ? '#ffffff' : '#334155',
                cursor: 'pointer',
              }}
            >
              Rejected
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: '1 1 300px', justifyContent: 'flex-end' }}>
            <div style={{ display: 'flex', alignItems: 'center', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.35rem 0.75rem', width: '100%', maxWidth: '320px' }}>
              <Search size={15} color="#94a3b8" style={{ marginRight: '0.5rem', flexShrink: 0 }} />
              <input
                type="text"
                placeholder="Search hospital, contact, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    void fetchHospitals();
                  }
                }}
                style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '0.82rem', color: '#0f172a' }}
              />
            </div>

            <button
              onClick={fetchHospitals}
              disabled={loading}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#475569', padding: '0.45rem 0.85rem', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
              Refresh Queue
            </button>
          </div>
        </div>

        {/* Hospital Applications Table */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  <th style={{ padding: '0.9rem 1.25rem' }}>Hospital Details</th>
                  <th style={{ padding: '0.9rem 1rem' }}>Contact Official</th>
                  <th style={{ padding: '0.9rem 1rem' }}>Address</th>
                  <th style={{ padding: '0.9rem 1rem' }}>Submitted Date</th>
                  <th style={{ padding: '0.9rem 1rem' }}>Approval Status</th>
                  <th style={{ padding: '0.9rem 1.25rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && hospitals.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                      <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.5rem' }} />
                      <p>Loading hospital applications...</p>
                    </td>
                  </tr>
                ) : hospitals.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                      <Building2 size={36} color="#94a3b8" style={{ marginBottom: '0.5rem' }} />
                      <p style={{ fontWeight: 600 }}>No hospital applications found in this view.</p>
                    </td>
                  </tr>
                ) : (
                  hospitals.map((hospital) => {
                    const isPending = hospital.approvalStatus === 'PENDING';
                    const isApproved = hospital.approvalStatus === 'APPROVED';
                    const isRejected = hospital.approvalStatus === 'REJECTED';

                    return (
                      <tr key={hospital.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '1rem 1.25rem' }}>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{hospital.hospitalName || hospital.fullName}</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#64748b', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                            <Mail size={13} />
                            <span>{hospital.email}</span>
                          </div>
                        </td>

                        <td style={{ padding: '1rem' }}>
                          <div style={{ fontWeight: 600, color: '#1e293b' }}>{hospital.contactPerson || 'Administrative Officer'}</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#64748b', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                            <Phone size={13} />
                            <span>{hospital.phone}</span>
                          </div>
                        </td>

                        <td style={{ padding: '1rem', color: '#334155', maxWidth: '240px' }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.35rem' }}>
                            <MapPin size={14} style={{ flexShrink: 0, marginTop: '2px', color: '#94a3b8' }} />
                            <span>{hospital.address || 'Standard Medical Facility'}</span>
                          </div>
                        </td>

                        <td style={{ padding: '1rem', color: '#64748b', fontSize: '0.82rem' }}>
                          {new Date(hospital.createdAt).toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>

                        <td style={{ padding: '1rem' }}>
                          {isPending && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700 }}>
                              <Clock size={12} />
                              PENDING REVIEW
                            </span>
                          )}
                          {isApproved && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: '#dcfce7', color: '#166534', border: '1px solid #86efac', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700 }}>
                              <CheckCircle2 size={12} />
                              APPROVED
                            </span>
                          )}
                          {isRejected && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', background: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5', padding: '0.25rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700 }}>
                              <XCircle size={12} />
                              REJECTED
                            </span>
                          )}
                        </td>

                        <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                          {isPending ? (
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                              <button
                                onClick={() => setPendingAction({ type: 'APPROVE', hospital })}
                                style={{ background: '#16a34a', color: '#ffffff', border: 'none', padding: '0.4rem 0.75rem', borderRadius: '5px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => setPendingAction({ type: 'REJECT', hospital })}
                                style={{ background: '#dc2626', color: '#ffffff', border: 'none', padding: '0.4rem 0.75rem', borderRadius: '5px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: '0.8rem', fontStyle: 'italic' }}>
                              Decision Finalized
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Confirmation Dialog Modal */}
      {pendingAction && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 1000 }}>
          <div style={{ background: '#ffffff', borderRadius: '8px', maxWidth: '480px', width: '100%', padding: '1.75rem', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              {pendingAction.type === 'APPROVE' ? (
                <div style={{ background: '#dcfce7', padding: '0.5rem', borderRadius: '6px' }}>
                  <UserCheck size={24} color="#16a34a" />
                </div>
              ) : (
                <div style={{ background: '#fee2e2', padding: '0.5rem', borderRadius: '6px' }}>
                  <AlertTriangle size={24} color="#dc2626" />
                </div>
              )}
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                  {pendingAction.type === 'APPROVE' ? 'Confirm Hospital Authorization' : 'Reject Hospital Application'}
                </h3>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Institutional Compliance Review</span>
              </div>
            </div>

            <p style={{ fontSize: '0.9rem', color: '#334155', lineHeight: 1.5, marginBottom: '1rem' }}>
              {pendingAction.type === 'APPROVE' ? (
                <>
                  Are you sure you want to approve <strong>{pendingAction.hospital.hospitalName || pendingAction.hospital.fullName}</strong>?
                  This action authorizes the hospital account to authenticate and request medical resources across the LifeLink network.
                </>
              ) : (
                <>
                  Are you sure you want to reject the registration application for <strong>{pendingAction.hospital.hospitalName || pendingAction.hospital.fullName}</strong>?
                  The account credentials will be blocked from logging into the platform.
                </>
              )}
            </p>

            {pendingAction.type === 'REJECT' && (
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#334155', marginBottom: '0.4rem' }}>
                  Rejection Reason (Optional, visible to the institution)
                </label>
                <textarea
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                  placeholder="e.g. Physical license could not be verified, or invalid regulatory documentation."
                  rows={3}
                  style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.5rem', fontSize: '0.82rem', color: '#0f172a', resize: 'vertical' }}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                onClick={() => setPendingAction(null)}
                disabled={actionLoading}
                style={{ padding: '0.5rem 1rem', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, color: '#475569', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAction}
                disabled={actionLoading}
                style={{
                  padding: '0.5rem 1.25rem',
                  background: pendingAction.type === 'APPROVE' ? '#16a34a' : '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {actionLoading ? 'Processing...' : pendingAction.type === 'APPROVE' ? 'Confirm Approval' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
