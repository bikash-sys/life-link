import React, { useState, useEffect } from 'react';
import {
  Activity,
  ShieldAlert,
  CheckCircle2,
  Server,
  ClipboardList,
  PlusCircle,
  Building2,
} from 'lucide-react';
import { apiClient, getStoredToken, setStoredToken } from './api/client';
import { AuthUser } from './types/api';
import { AuthPanel } from './components/AuthPanel';
import { RequestForm } from './components/RequestForm';
import { MyRequestsView } from './components/MyRequestsView';
import { FacilityDashboard } from './components/FacilityDashboard';

const API_URL = import.meta.env.VITE_API_BASE_URL
  ? import.meta.env.VITE_API_BASE_URL.replace(/\/api$/, '')
  : 'http://localhost:5001';

type ActiveTab = 'overview' | 'new-request' | 'my-requests' | 'facility-dashboard';

export const App: React.FC = () => {
  const [serverHealth, setServerHealth] = useState<{
    status: string;
    service?: string;
    timestamp?: string;
  } | null>(null);
  const [checkingServer, setCheckingServer] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const checkBackend = async () => {
    setCheckingServer(true);
    try {
      const res = await fetch(`${API_URL}/health`);
      if (res.ok) {
        const data = await res.json();
        setServerHealth(data);
      } else {
        setServerHealth({ status: 'offline' });
      }
    } catch {
      setServerHealth({ status: 'offline' });
    } finally {
      setCheckingServer(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      setCheckingServer(true);
      try {
        const res = await fetch(`${API_URL}/health`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted) setServerHealth(data);
        } else {
          if (isMounted) setServerHealth({ status: 'offline' });
        }
      } catch {
        if (isMounted) setServerHealth({ status: 'offline' });
      } finally {
        if (isMounted) setCheckingServer(false);
      }

      if (getStoredToken()) {
        try {
          const me = await apiClient.getMe();
          if (isMounted) setUser(me);
        } catch {
          setStoredToken(null);
        }
      }
    };

    void init();
    return () => {
      isMounted = false;
    };
  }, []);

  const isStaffOrAdmin = user?.role === 'FACILITY_STAFF' || user?.role === 'ADMIN';

  return (
    <div className="app-container">
      <header className="header-brand">
        <div className="brand-icon-wrapper">
          <Activity size={32} color="#ffffff" />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h1 className="brand-title">LifeLink</h1>
            <span className="brand-badge">
              <CheckCircle2 size={13} />
              Frontend Active
            </span>
          </div>
          <p className="brand-subtitle">
            Community Blood and Essential Medicine Availability Network
          </p>
        </div>
      </header>

      <AuthPanel
        user={user}
        onAuthChange={(nextUser) => {
          setUser(nextUser);
          if (!nextUser) {
            setActiveTab('overview');
          } else if (nextUser.role === 'FACILITY_STAFF' || nextUser.role === 'ADMIN') {
            setActiveTab('facility-dashboard');
          } else {
            setActiveTab('new-request');
          }
        }}
      />

      <nav className="main-nav" aria-label="Primary Navigation">
        <button
          type="button"
          className={`nav-pill ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          <Server size={15} />
          System Overview
        </button>
        {user && (
          <>
            <button
              type="button"
              className={`nav-pill ${activeTab === 'new-request' ? 'active' : ''}`}
              onClick={() => setActiveTab('new-request')}
            >
              <PlusCircle size={15} />
              New Request
            </button>
            <button
              type="button"
              className={`nav-pill ${activeTab === 'my-requests' ? 'active' : ''}`}
              onClick={() => setActiveTab('my-requests')}
            >
              <ClipboardList size={15} />
              My Requests
            </button>
            {isStaffOrAdmin && (
              <button
                type="button"
                className={`nav-pill ${activeTab === 'facility-dashboard' ? 'active' : ''}`}
                onClick={() => setActiveTab('facility-dashboard')}
              >
                <Building2 size={15} />
                Facility Dashboard
              </button>
            )}
          </>
        )}
      </nav>

      <main>
        {activeTab === 'overview' && (
          <section className="hero-card">
            <h2 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              Request & Inventory Coordination Network
            </h2>
            <p className="hero-description">
              LifeLink connects patients, healthcare providers, and verified facilities for
              real-time blood compatibility matching, medicine availability discovery, and
              atomic request fulfilment.
            </p>

            <div className="status-grid">
              <div className="status-card">
                <div className="card-header">
                  <span className="card-label">Client App</span>
                  <span className="pill-online">
                    <span className="pulse-dot"></span>
                    Active
                  </span>
                </div>
                <div className="card-value">React 18 + Vite</div>
                <div className="card-subtext">Port 5173 • TypeScript</div>
              </div>

              <div className="status-card">
                <div className="card-header">
                  <span className="card-label">Server API</span>
                  {serverHealth?.status === 'ok' ? (
                    <span className="pill-online">
                      <span className="pulse-dot"></span>
                      Connected
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      {checkingServer ? 'Checking...' : 'Standby'}
                    </span>
                  )}
                </div>
                <div className="card-value">Express API</div>
                <div className="card-subtext">
                  {serverHealth?.status === 'ok'
                    ? `${serverHealth.service} (${serverHealth.status})`
                    : `${API_URL}/health`}
                </div>
              </div>
            </div>

            <div className="actions-row">
              <button
                className="btn-primary"
                onClick={checkBackend}
                disabled={checkingServer}
                id="check-health-btn"
              >
                <Server size={16} />
                {checkingServer ? 'Pinging Server...' : 'Ping API Health Endpoint'}
              </button>
            </div>
          </section>
        )}

        {user && activeTab === 'new-request' && (
          <RequestForm
            onCreated={() => {
              setRefreshTrigger((n) => n + 1);
            }}
          />
        )}

        {user && activeTab === 'my-requests' && (
          <MyRequestsView refreshTrigger={refreshTrigger} />
        )}

        {user && isStaffOrAdmin && activeTab === 'facility-dashboard' && (
          <FacilityDashboard user={user} />
        )}

        <div className="disclaimer-banner" style={{ marginTop: '1.5rem' }}>
          <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Medical Safety Notice:</strong> LifeLink displays reported facility
            availability for informational coordination only. It does not guarantee live
            physical supply and does not replace emergency clinical assessment or professional
            cross-matching.
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
