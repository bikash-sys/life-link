import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, PlusCircle, ClipboardList, Building2 } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { RequestForm } from '../components/requests/RequestForm';
import { MyRequestsView } from '../components/requests/MyRequestsView';
import { FacilityDashboard } from '../components/requests/FacilityDashboard';
import { MedicalNotice } from '../components/common/MedicalNotice';
import { useAuth } from '../context/AuthContext';
import { AuthUser } from '../types/api';

type RequestTab = 'new' | 'mine' | 'facility';

export const RequestsPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<RequestTab>('mine');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const isStaffOrAdmin =
    user?.role === 'ADMIN' ||
    user?.role === 'HOSPITAL' ||
    user?.role === 'FACILITY_STAFF';

  // Adapt UserProfile to AuthUser format expected by FacilityDashboard
  const authUser: AuthUser | null = user
    ? {
        id: user.id,
        email: user.email,
        fullName: user.name,
        phone: '',
        role: user.role === 'ADMIN' ? 'ADMIN' : user.role === 'HOSPITAL' ? 'HOSPITAL' : 'USER',
        facilityId: null,
      }
    : null;

  return (
    <AppLayout
      activeNav="requests"
      title="Clinical Requisitions"
      subtitle="Real-time blood compatibility matching, medicine requests, and facility fulfillment dispatch."
    >
      {/* Breadcrumb Navigation & Tabs */}
      <div className="page-header-row" style={{ marginBottom: '1.25rem' }}>
        <nav className="breadcrumb-nav" aria-label="Breadcrumb">
          <ol className="breadcrumb-list">
            <li className="breadcrumb-item">
              <Link to="/dashboard" className="breadcrumb-link">
                Dashboard
              </Link>
            </li>
            <li className="breadcrumb-separator" aria-hidden="true">
              <ChevronRight size={14} />
            </li>
            <li className="breadcrumb-item breadcrumb-current" aria-current="page">
              Requests & Coordination
            </li>
          </ol>
        </nav>

        {/* Tab Switcher Pills */}
        <div style={{ display: 'flex', gap: '0.5rem', background: '#e2e8f0', padding: '3px', borderRadius: '8px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('mine')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 0.85rem',
              fontSize: '0.82rem',
              fontWeight: 700,
              borderRadius: '6px',
              border: 'none',
              background: activeTab === 'mine' ? '#ffffff' : 'transparent',
              color: activeTab === 'mine' ? '#0f172a' : '#64748b',
              boxShadow: activeTab === 'mine' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              cursor: 'pointer',
            }}
          >
            <ClipboardList size={15} />
            <span>My Requisitions</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('new')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.45rem 0.85rem',
              fontSize: '0.82rem',
              fontWeight: 700,
              borderRadius: '6px',
              border: 'none',
              background: activeTab === 'new' ? '#ffffff' : 'transparent',
              color: activeTab === 'new' ? '#0f172a' : '#64748b',
              boxShadow: activeTab === 'new' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              cursor: 'pointer',
            }}
          >
            <PlusCircle size={15} />
            <span>New Requisition</span>
          </button>

          {isStaffOrAdmin && authUser && (
            <button
              type="button"
              onClick={() => setActiveTab('facility')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.85rem',
                fontSize: '0.82rem',
                fontWeight: 700,
                borderRadius: '6px',
                border: 'none',
                background: activeTab === 'facility' ? '#ffffff' : 'transparent',
                color: activeTab === 'facility' ? '#0f172a' : '#64748b',
                boxShadow: activeTab === 'facility' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                cursor: 'pointer',
              }}
            >
              <Building2 size={15} />
              <span>Facility Dispatch</span>
            </button>
          )}
        </div>
      </div>

      {/* Notice Banner */}
      <div className="notice-container" style={{ marginBottom: '1.25rem' }}>
        <MedicalNotice />
      </div>

      {/* Tab Panels */}
      {activeTab === 'mine' && (
        <div className="requests-view-container">
          <MyRequestsView refreshTrigger={refreshTrigger} />
        </div>
      )}

      {activeTab === 'new' && (
        <div className="requests-view-container">
          <RequestForm
            onCreated={() => {
              setRefreshTrigger((prev) => prev + 1);
              setActiveTab('mine');
            }}
          />
        </div>
      )}

      {activeTab === 'facility' && isStaffOrAdmin && authUser && (
        <div className="requests-view-container">
          <FacilityDashboard user={authUser} />
        </div>
      )}
    </AppLayout>
  );
};
