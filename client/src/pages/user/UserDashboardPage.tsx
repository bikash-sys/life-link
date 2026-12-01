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
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
        {/* Welcome Header Card */}
        <div
          style={{
            background: '#ffffff',
            color: '#0f172a',
            borderRadius: '0.75rem',
            border: '1px solid #e2e8f0',
            padding: '1.75rem',
            marginBottom: '1.75rem',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
          }}
        >
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, margin: '0 0 0.4rem' }}>
            Welcome back, {user?.fullName || user?.name || 'Requester'}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.92rem', margin: '0 0 1.25rem', maxWidth: '650px' }}>
            Search real-time blood and essential medicine availability across verified hospitals, raise requests, and track fulfillment progress.
          </p>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link
              to="/availability/blood"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                background: '#2563eb',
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
                color: '#2563eb',
                border: '1px solid #bfdbfe',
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
                background: '#f8fafc',
                color: '#0f172a',
                border: '1px solid #cbd5e1',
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
          <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>TOTAL MY REQUESTS</span>
              <Activity size={18} color="#64748b" />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.5rem' }}>
              {loading ? '—' : myRequests.length}
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#eab308' }}>PENDING REQUESTS</span>
              <Clock size={18} color="#eab308" />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.5rem' }}>
              {loading ? '—' : pendingCount}
            </div>
          </div>

          <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#16a34a' }}>COMPLETED REQUESTS</span>
              <ShieldCheck size={18} color="#16a34a" />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.5rem' }}>
              {loading ? '—' : fulfilledCount}
            </div>
          </div>
        </div>

        {/* Recent Requests Section */}
        <div style={{ background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e8f0', padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>Recent Request History</h2>
            <Link
              to="/my-requests"
              style={{
                fontSize: '0.85rem',
                fontWeight: 600,
                color: '#ef4444',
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
            <div style={{ padding: '1.5rem', textAlign: 'center', color: '#dc2626' }}>
              <p>{error}</p>
              <button onClick={loadMyRequests} style={{ padding: '0.4rem 0.9rem', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '0.375rem', cursor: 'pointer' }}>Retry</button>
            </div>
          ) : loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>Loading your requests...</div>
          ) : myRequests.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>
              <p style={{ margin: '0 0 1rem' }}>You have not submitted any blood or medicine requests yet.</p>
              <Link
                to="/availability/blood"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 1rem',
                  borderRadius: '0.375rem',
                  background: '#fef2f2',
                  color: '#dc2626',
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
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '0.75rem' }}>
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
                      <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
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
                              background: r.urgency === 'CRITICAL' ? '#fee2e2' : r.urgency === 'URGENT' ? '#ffedd5' : '#f1f5f9',
                              color: r.urgency === 'CRITICAL' ? '#b91c1c' : r.urgency === 'URGENT' ? '#c2410c' : '#475569',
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
                              background: r.status === 'FULFILLED' ? '#dcfce7' : r.status === 'PENDING' ? '#fef9c3' : '#f1f5f9',
                              color: r.status === 'FULFILLED' ? '#166534' : r.status === 'PENDING' ? '#854d0e' : '#475569',
                            }}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem', color: '#64748b' }}>{new Date(r.createdAt).toLocaleDateString()}</td>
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
