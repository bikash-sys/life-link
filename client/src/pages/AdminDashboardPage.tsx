import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Mail,
  Phone,
  MapPin,
  UserCheck,
  Search,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppNavbar } from '../components/common/AppNavbar';
import { apiClient } from '../api/client';
import { HospitalApplication, HospitalApprovalStatus, AdminStats } from '../types/api';

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [hospitals, setHospitals] = useState<HospitalApplication[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentRequests, setRecentRequests] = useState<any[]>([]);
  const [recentRegistrations, setRecentRegistrations] = useState<any[]>([]);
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
  const [rejectionError, setRejectionError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  // Hospital Detail / Edit / Suspend Modal
  const [selectedHospital, setSelectedHospital] = useState<HospitalApplication | null>(null);
  const [hospitalDetail, setHospitalDetail] = useState<any | null>(null);
  const [isEditingHospital, setIsEditingHospital] = useState(false);
  const [editHospName, setEditHospName] = useState('');
  const [editHospContact, setEditHospContact] = useState('');
  const [editHospPhone, setEditHospPhone] = useState('');
  const [editHospAddress, setEditHospAddress] = useState('');

  const fetchHospitals = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const statusParam = filterStatus === 'ALL' ? undefined : filterStatus;
      const hospitalList = await apiClient.listHospitalApplications(statusParam, searchQuery);
      setHospitals(hospitalList);
      try {
        const overview = await apiClient.getAdminOverview();
        if (overview?.stats) {
          setStats(overview.stats);
          setRecentRequests(overview.recentRequests || []);
          setRecentRegistrations(overview.recentRegistrations || []);
        }
      } catch {
        try {
          const statsData = await apiClient.getAdminStats();
          if (statsData) setStats(statsData);
        } catch {
          // Non-critical if mocked in unit test
        }
      }
    } catch (err: any) {
      if (typeof window !== 'undefined') {
        setErrorMsg(err.message || 'Failed to load hospital applications');
      }
    } finally {
      if (typeof window !== 'undefined') {
        setLoading(false);
      }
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
    if (pendingAction.type === 'REJECT' && !rejectionReasonInput.trim()) {
      setRejectionError('A rejection reason is mandatory.');
      return;
    }
    setRejectionError(null);
    setActionLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (pendingAction.type === 'APPROVE') {
        await apiClient.approveHospital(pendingAction.hospital.id);
        setSuccessMsg(`Successfully approved "${pendingAction.hospital.hospitalName || pendingAction.hospital.fullName}". The hospital account can now access the network.`);
      } else {
        await apiClient.rejectHospital(pendingAction.hospital.id, rejectionReasonInput.trim());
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

  const openHospitalDetails = async (hospital: HospitalApplication) => {
    setSelectedHospital(hospital);
    setIsEditingHospital(false);
    setEditHospName(hospital.hospitalName || hospital.fullName || '');
    setEditHospContact(hospital.contactPerson || '');
    setEditHospPhone(hospital.phone || '');
    setEditHospAddress(hospital.address || '');
    setHospitalDetail(null);
    try {
      const detail = await apiClient.getHospitalDetails(hospital.id);
      setHospitalDetail(detail);
    } catch {
      // Optional detail
    }
  };

  const handleSaveHospitalEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHospital) return;
    try {
      const updated = await apiClient.updateUser(selectedHospital.id, {
        hospitalName: editHospName,
        fullName: editHospName,
        contactPerson: editHospContact,
        phone: editHospPhone,
        address: editHospAddress,
      });
      setSelectedHospital(updated);
      setIsEditingHospital(false);
      setSuccessMsg('Hospital details updated.');
      await fetchHospitals();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update hospital');
    }
  };

  const handleToggleHospitalStatus = async (hospital: HospitalApplication) => {
    const newStatus = (hospital.status || 'ACTIVE') === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      const updated = await apiClient.updateUser(hospital.id, { status: newStatus });
      setSelectedHospital(updated);
      setSuccessMsg(`Hospital account status set to ${newStatus}.`);
      await fetchHospitals();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update hospital status');
    }
  };

  const pendingCount = stats ? stats.pendingHospitals : hospitals.filter((h) => h.approvalStatus === 'PENDING').length;
  const approvedCount = stats ? stats.approvedHospitals : hospitals.filter((h) => h.approvalStatus === 'APPROVED').length;
  const rejectedCount = stats ? stats.rejectedHospitals : hospitals.filter((h) => h.approvalStatus === 'REJECTED').length;
  const totalCount = stats ? stats.totalHospitals : hospitals.length;
  const totalUsers = stats ? stats.totalUsers : 0;
  const totalRequests = stats?.totalRequests ?? 0;
  const pendingRequests = stats?.pendingRequests ?? 0;
  const urgentRequests = stats?.urgentRequests ?? 0;
  const completedRequests = stats?.completedRequests ?? 0;
  const bloodRequests = stats?.bloodRequests ?? 0;
  const medicineRequests = stats?.medicineRequests ?? 0;

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', color: '#0f172a' }}>
      <AppNavbar />

      {/* Main Content Area */}
      <main style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Admin Dashboard
            </h1>
            <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              Institutional Compliance &amp; Hospital Approvals
            </p>
          </div>
        </div>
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

        {/* Requests Metrics Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.85rem', marginBottom: '1.75rem' }}>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b' }}>TOTAL REQUESTS</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>{totalRequests}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#d97706' }}>PENDING REQUESTS</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#d97706', marginTop: '0.25rem' }}>{pendingRequests}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#dc2626' }}>URGENT / CRITICAL</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#dc2626', marginTop: '0.25rem' }}>{urgentRequests}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#16a34a' }}>COMPLETED</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#16a34a', marginTop: '0.25rem' }}>{completedRequests}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#991b1b' }}>BLOOD REQUESTS</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#991b1b', marginTop: '0.25rem' }}>{bloodRequests}</div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#1d4ed8' }}>MEDICINE REQUESTS</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#1d4ed8', marginTop: '0.25rem' }}>{medicineRequests}</div>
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
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.45rem', flexWrap: 'wrap' }}>
                            {isPending && (
                              <>
                                <button
                                  onClick={() => setPendingAction({ type: 'APPROVE', hospital })}
                                  style={{ background: '#16a34a', color: '#ffffff', border: 'none', padding: '0.4rem 0.75rem', borderRadius: '5px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => { setPendingAction({ type: 'REJECT', hospital }); setRejectionError(null); }}
                                  style={{ background: '#dc2626', color: '#ffffff', border: 'none', padding: '0.4rem 0.75rem', borderRadius: '5px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => void openHospitalDetails(hospital)}
                              style={{ background: '#f8fafc', color: '#2563eb', border: '1px solid #cbd5e1', padding: '0.4rem 0.75rem', borderRadius: '5px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                            >
                              Details
                            </button>
                          </div>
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
                  Rejection Reason (Mandatory, visible to the institution)
                </label>
                <textarea
                  value={rejectionReasonInput}
                  onChange={(e) => { setRejectionReasonInput(e.target.value); setRejectionError(null); }}
                  placeholder="e.g. Physical license could not be verified, or invalid regulatory documentation."
                  rows={3}
                  style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.5rem', fontSize: '0.82rem', color: '#0f172a', resize: 'vertical' }}
                />
                {rejectionError && (
                  <p style={{ color: '#dc2626', fontSize: '0.78rem', margin: '0.35rem 0 0' }}>{rejectionError}</p>
                )}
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

      {/* Hospital Details / Edit / Suspend Modal */}
      {selectedHospital && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 1000 }}>
          <div style={{ background: '#ffffff', borderRadius: '8px', maxWidth: '640px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem' }}>
            <h3 style={{ margin: '0 0 0.75rem', fontSize: '1.2rem', fontWeight: 700, color: '#0f172a' }}>
              Hospital Account Details — {selectedHospital.hospitalName || selectedHospital.fullName}
            </h3>

            {isEditingHospital ? (
              <form onSubmit={handleSaveHospitalEdit} style={{ background: '#f8fafc', padding: '1rem', borderRadius: '6px', border: '1px solid #e2e8f0', marginBottom: '1rem' }}>
                <div style={{ marginBottom: '0.65rem' }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.2rem' }}>Hospital Name</label>
                  <input type="text" required value={editHospName} onChange={(e) => setEditHospName(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '4px', border: '1px solid #cbd5e1' }} />
                </div>
                <div style={{ marginBottom: '0.65rem' }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.2rem' }}>Contact Person</label>
                  <input type="text" value={editHospContact} onChange={(e) => setEditHospContact(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '4px', border: '1px solid #cbd5e1' }} />
                </div>
                <div style={{ marginBottom: '0.65rem' }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.2rem' }}>Phone</label>
                  <input type="text" required value={editHospPhone} onChange={(e) => setEditHospPhone(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '4px', border: '1px solid #cbd5e1' }} />
                </div>
                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.2rem' }}>Address</label>
                  <input type="text" value={editHospAddress} onChange={(e) => setEditHospAddress(e.target.value)} style={{ width: '100%', padding: '0.45rem', borderRadius: '4px', border: '1px solid #cbd5e1' }} />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="submit" style={{ padding: '0.45rem 0.9rem', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>Save Changes</button>
                  <button type="button" onClick={() => setIsEditingHospital(false)} style={{ padding: '0.45rem 0.9rem', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.8rem', cursor: 'pointer' }}>Cancel</button>
                </div>
              </form>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                <div><span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>Email</span><strong>{selectedHospital.email}</strong></div>
                <div><span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>Phone</span><strong>{selectedHospital.phone}</strong></div>
                <div><span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>Contact Person</span><strong>{selectedHospital.contactPerson || '—'}</strong></div>
                <div><span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>Account Status</span><strong>{selectedHospital.status || 'ACTIVE'}</strong></div>
                <div style={{ gridColumn: '1 / -1' }}><span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>Address</span><strong>{selectedHospital.address || '—'}</strong></div>
              </div>
            )}

            {hospitalDetail && (
              <div style={{ background: '#f8fafc', padding: '0.85rem', borderRadius: '6px', border: '1px solid #e2e8f0', marginBottom: '1.25rem', fontSize: '0.82rem' }}>
                <div style={{ fontWeight: 700, marginBottom: '0.4rem' }}>Facility Activity, Location &amp; Google Sheets Sync</div>
                <div>Linked Facility: <strong>{hospitalDetail.facility?.name || 'Not linked to a facility record'}</strong></div>
                <div>Blood Batches: <strong>{hospitalDetail.bloodInventoryCount}</strong> | Medicine Batches: <strong>{hospitalDetail.medicineInventoryCount}</strong> | Recent Requests: <strong>{hospitalDetail.recentRequests?.length || 0}</strong></div>
                <div style={{ marginTop: '0.4rem' }}>
                  Coordinates:{' '}
                  <strong>
                    {hospitalDetail.facility?.latitude != null && hospitalDetail.facility?.longitude != null
                      ? `${hospitalDetail.facility.latitude}, ${hospitalDetail.facility.longitude}`
                      : selectedHospital.latitude != null && selectedHospital.longitude != null
                      ? `${selectedHospital.latitude}, ${selectedHospital.longitude}`
                      : 'Not set'}
                  </strong>
                </div>
                <div style={{ marginTop: '0.3rem' }}>
                  Sheet Link:{' '}
                  {hospitalDetail.facility?.sheetUrl || selectedHospital.sheetUrl ? (
                    <a
                      href={hospitalDetail.facility?.sheetUrl || selectedHospital.sheetUrl || '#'}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: '#2563eb' }}
                    >
                      Open Linked Google Sheet
                    </a>
                  ) : (
                    <strong>Not linked</strong>
                  )}
                </div>
                <div style={{ marginTop: '0.3rem' }}>
                  Sync Status: <strong>{hospitalDetail.facility?.syncStatus || 'NEVER_SYNCED'}</strong>
                  {hospitalDetail.facility?.isStale && (
                    <span style={{ marginLeft: '0.4rem', color: '#b45309', fontWeight: 700 }}>(STALE)</span>
                  )}
                  {hospitalDetail.facility?.lastSuccessfulSyncAt && (
                    <span style={{ marginLeft: '0.5rem', color: '#64748b' }}>
                      Last OK: {new Date(hospitalDetail.facility.lastSuccessfulSyncAt).toLocaleString()}
                    </span>
                  )}
                </div>
                {hospitalDetail.facility?.lastSyncError && (
                  <div style={{ marginTop: '0.3rem', color: '#dc2626' }}>
                    Last Sync Error: {hospitalDetail.facility.lastSyncError}
                  </div>
                )}
                {hospitalDetail.facility?.id && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiClient.adminSyncHospitalSheet(selectedHospital.id);
                        const refreshed = await apiClient.getHospitalDetails(selectedHospital.id);
                        setHospitalDetail(refreshed);
                      } catch {
                        // Errors are captured on lastSyncError
                      }
                    }}
                    style={{ marginTop: '0.5rem', padding: '0.35rem 0.7rem', background: '#0f172a', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    Trigger Sheet Sync Now
                  </button>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.6rem', borderTop: '1px solid #e2e8f0', paddingTop: '1rem', flexWrap: 'wrap' }}>
              <button onClick={() => setIsEditingHospital((v) => !v)} style={{ padding: '0.45rem 0.9rem', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer' }}>
                Edit Hospital Details
              </button>
              <button
                onClick={() => void handleToggleHospitalStatus(selectedHospital)}
                style={{
                  padding: '0.45rem 0.9rem',
                  background: (selectedHospital.status || 'ACTIVE') === 'ACTIVE' ? '#fef2f2' : '#f0fdf4',
                  color: (selectedHospital.status || 'ACTIVE') === 'ACTIVE' ? '#dc2626' : '#166534',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {(selectedHospital.status || 'ACTIVE') === 'ACTIVE' ? 'Suspend Hospital' : 'Reactivate Hospital'}
              </button>
              <button onClick={() => setSelectedHospital(null)} style={{ marginLeft: 'auto', padding: '0.45rem 0.9rem', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer' }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recent Activity Overview Panels */}
      {(recentRequests.length > 0 || recentRegistrations.length > 0) && (
        <section style={{ maxWidth: '1200px', margin: '0 auto 2.5rem', padding: '0 1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.25rem' }}>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Recent Requests</h3>
              <button onClick={() => navigate('/admin/requests')} style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>View All</button>
            </div>
            {recentRequests.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: '#64748b' }}>No recent requests.</p>
            ) : (
              recentRequests.slice(0, 5).map((r: any) => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9', fontSize: '0.82rem' }}>
                  <span><strong>{r.requestType}</strong> — {r.requestNumber || r.id.substring(0, 8)}</span>
                  <span style={{ color: '#64748b' }}>{r.status}</span>
                </div>
              ))
            )}
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Recent Registrations</h3>
              <button onClick={() => navigate('/admin/users')} style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>View All</button>
            </div>
            {recentRegistrations.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: '#64748b' }}>No recent registrations.</p>
            ) : (
              recentRegistrations.slice(0, 5).map((u: any) => (
                <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9', fontSize: '0.82rem' }}>
                  <span><strong>{u.fullName}</strong> ({u.role})</span>
                  <span style={{ color: '#64748b' }}>{new Date(u.createdAt).toLocaleDateString()}</span>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
};
