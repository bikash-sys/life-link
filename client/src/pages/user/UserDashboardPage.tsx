import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AppNavbar } from '../../components/common/AppNavbar';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { RequestRecord } from '../../types/api';
import { Droplet, Pill, Clock, ShieldCheck, ArrowRight, Activity, PlusCircle } from 'lucide-react';

export const UserDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [myRequests, setMyRequests] = useState<RequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMyRequests = () => {
    setLoading(true);
    setError(null);
    apiClient
      .listRequests({ scope: 'mine' })
      .then((res) => setMyRequests(res.data))
      .catch((err: any) => setError(err.message || 'Failed to load your requests'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMyRequests();
  }, []);

  const pendingCount = myRequests.filter((r) => r.status === 'PENDING').length;
  const fulfilledCount = myRequests.filter((r) => r.status === 'FULFILLED').length;

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
        {/* Welcome Header Card */}
        <div
          style={{
            background: '#ffffff',
            color: '#2c3530',
            borderRadius: '0.75rem',
            border: '1px solid #e2e6da',
            padding: '1.75rem',
            marginBottom: '1.75rem',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
          }}
        >
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, margin: '0 0 0.4rem' }}>
            Welcome back, {user?.fullName || user?.name || 'Requester'}
          </h1>
          <p style={{ color: '#657166', fontSize: '0.92rem', margin: '0 0 1.25rem', maxWidth: '650px' }}>
            Search real-time blood and essential medicine availability across verified hospitals, raise requests, and track fulfillment progress.
          </p>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link
              to="/availability/blood"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                background: '#657166',
                color: '#ffffff',
                padding: '0.6rem 1.15rem',
                borderRadius: '0.5rem',
                fontWeight: 600,
                fontSize: '0.85rem',
                textDecoration: 'none',
              }}
            >
              <Droplet size={16} /> Search Blood Availability
            </Link>
            <Link
              to="/availability/medicine"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                background: '#ffffff',
                color: '#657166',
                border: '1px solid #cfd6c4',
                padding: '0.6rem 1.15rem',
                borderRadius: '0.5rem',
                fontWeight: 600,
                fontSize: '0.85rem',
                textDecoration: 'none',
              }}
            >
              <Pill size={16} /> Search Medicine Availability
            </Link>
            <Link
              to="/requests/new"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                background: '#f8f4ee',
                color: '#2c3530',
                border: '1px solid #cfd6c4',
                padding: '0.6rem 1.15rem',
                borderRadius: '0.5rem',
                fontWeight: 600,
                fontSize: '0.85rem',
                textDecoration: 'none',
              }}
            >
              <PlusCircle size={16} /> Raise a Request
            </Link>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
          <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#657166' }}>TOTAL MY REQUESTS</span>
              <Activity size={18} color="#657166" />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', marginTop: '0.5rem' }}>
              {loading ? '—' : myRequests.length}
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#d9a15c' }}>PENDING Request</span>
              <Clock size={18} color="#d9a15c" />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', marginTop: '0.5rem' }}>
              {loading ? '—' : pendingCount}
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#5c8a66' }}>COMPLETED REQUESTS</span>
              <ShieldCheck size={18} color="#5c8a66" />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', marginTop: '0.5rem' }}>
              {loading ? '—' : fulfilledCount}
            </div>
          </div>
        </div>

        {/* Recent Requests Section */}
        <div style={{ background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#2c3530', margin: 0 }}>Recent Request History</h2>
            <Link
              to="/my-requests"
              style={{
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#d0694f',
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              View all My Requests <ArrowRight size={15} />
            </Link>
          </div>

          {error ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: '#b8503a' }}>
              <p>{error}</p>
              <button onClick={loadMyRequests} style={{ padding: '0.4rem 0.9rem', background: '#b8503a', color: '#fff', border: 'none', borderRadius: '0.375rem', cursor: 'pointer' }}>Retry</button>
            </div>
          ) : loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#657166' }}>Loading your requests...</div>
          ) : myRequests.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: '#657166' }}>
              <p style={{ margin: '0 0 1rem' }}>You have not submitted any blood or medicine requests yet.</p>
              <Link
                to="/availability/blood"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 1rem',
                  borderRadius: '0.375rem',
                  background: '#fbeae3',
                  color: '#b8503a',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  textDecoration: 'none',
                }}
              >
                Search Blood Availability
              </Link>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ background: '#f8f4ee', borderBottom: '1px solid #e2e6da', color: '#657166', fontSize: '0.75rem' }}>
                    <th style={{ padding: '0.65rem 0.75rem' }}>REQUEST #</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>TYPE</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>QUANTITY</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>URGENCY</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>STATUS</th>
                    <th style={{ padding: '0.65rem 0.75rem' }}>DATE</th>
                  </tr>
                </thead>
                <tbody>
                  {myRequests.slice(0, 5).map((r) => {
                    const qty = r.items?.[0]?.quantityRequested || 1;
                    return (
                      <tr key={r.id} style={{ borderBottom: '1px solid #f2f5ef' }}>
                        <td style={{ padding: '0.75rem', fontFamily: 'monospace', fontSize: '0.78rem' }}>{r.requestNumber || r.id.substring(0, 8)}</td>
                        <td style={{ padding: '0.75rem', fontWeight: 600 }}>{r.requestType}</td>
                        <td style={{ padding: '0.75rem' }}>{qty} units</td>
                        <td style={{ padding: '0.75rem' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '0.1rem 0.4rem',
                              borderRadius: '0.2rem',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              background: r.urgency === 'CRITICAL' ? '#f8dcd1' : r.urgency === 'URGENT' ? '#fde8d3' : '#f2f5ef',
                              color: r.urgency === 'CRITICAL' ? '#9f432f' : r.urgency === 'URGENT' ? '#b5603a' : '#535f56',
                            }}
                          >
                            {r.urgency}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '0.15rem 0.45rem',
                              borderRadius: '0.25rem',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              background: r.status === 'FULFILLED' ? '#d3e6d5' : r.status === 'PENDING' ? '#fdf3e6' : '#f2f5ef',
                              color: r.status === 'FULFILLED' ? '#3e6648' : r.status === 'PENDING' ? '#7c5a25' : '#535f56',
                            }}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem', color: '#657166' }}>{new Date(r.createdAt).toLocaleDateString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
