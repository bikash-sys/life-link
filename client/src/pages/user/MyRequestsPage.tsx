import React, { useState, useEffect, useMemo } from 'react';
import { AppNavbar } from '../../components/common/AppNavbar';
import { apiClient } from '../../api/client';
import { RequestRecord, RequestStatus, RequestType } from '../../types/api';
import { RefreshCw, X, Search } from 'lucide-react';

export const MyRequestsPage: React.FC = () => {
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<RequestType | ''>('');
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>('');

  // Detail modal
  const [detailReq, setDetailReq] = useState<RequestRecord | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Cancel modal
  const [cancelModalReq, setCancelModalReq] = useState<RequestRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadMyRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listRequests({
        scope: 'mine',
        requestType: typeFilter,
        status: statusFilter,
      });
      setRequests(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load your requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMyRequests();
  }, [typeFilter, statusFilter]);

  const filteredRequests = useMemo(() => {
    if (!search.trim()) return requests;
    const term = search.trim().toLowerCase();
    return requests.filter((r) => {
      const firstItem = r.items?.[0];
      return (
        r.id.toLowerCase().includes(term) ||
        (r.requestNumber && r.requestNumber.toLowerCase().includes(term)) ||
        (r.facilityName && r.facilityName.toLowerCase().includes(term)) ||
        (firstItem?.bloodGroup && firstItem.bloodGroup.toLowerCase().includes(term)) ||
        (firstItem?.medicineName && firstItem.medicineName.toLowerCase().includes(term))
      );
    });
  }, [requests, search]);

  const openDetails = async (r: RequestRecord) => {
    setDetailReq(r);
    setLoadingDetail(true);
    try {
      const full = await apiClient.getRequestById(r.id);
      setDetailReq(full);
    } catch {
      // Keep summary if detail fetch fails
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelModalReq) return;
    setCancelLoading(true);
    setCancelError(null);
    try {
      await apiClient.cancelRequest(cancelModalReq.id, cancelReason);
      setCancelModalReq(null);
      setCancelReason('');
      await loadMyRequests();
    } catch (err: any) {
      setCancelError(err.message || 'Failed to cancel request');
    } finally {
      setCancelLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: 0 }}>My Requests</h1>
            <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              Track the progress, status timeline, and fulfillment of your submitted blood and medicine requests.
            </p>
          </div>
          <button
            onClick={() => void loadMyRequests()}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.5rem 0.85rem',
              borderRadius: '0.375rem',
              background: '#ffffff',
              border: '1px solid #cfd6c4',
              color: '#535f56',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div style={{ background: '#ffffff', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #e2e6da', marginBottom: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: 1, minWidth: '220px', position: 'relative' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#657166', display: 'block', marginBottom: '0.25rem' }}>Search Requests</label>
            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: '#949e95' }} />
              <input
                type="text"
                placeholder="Search request #, facility, blood group, medicine..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.75rem 0.5rem 2.1rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem' }}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#657166', display: 'block', marginBottom: '0.25rem' }}>Type</label>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} style={{ padding: '0.5rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', background: '#ffffff' }}>
              <option value="">All Types</option>
              <option value="BLOOD">Blood</option>
              <option value="MEDICINE">Medicine</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#657166', display: 'block', marginBottom: '0.25rem' }}>Status</label>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} style={{ padding: '0.5rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', background: '#ffffff' }}>
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="RESERVED">Reserved</option>
              <option value="FULFILLED">Fulfilled</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        {error && (
          <div style={{ padding: '1rem', borderRadius: '0.5rem', background: '#fbeae3', border: '1px solid #f3c3b2', color: '#b8503a', marginBottom: '1.5rem' }}>
            {error}
          </div>
        )}

        {/* Table */}
        <div style={{ background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#657166' }}>Loading your requests...</div>
          ) : filteredRequests.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#657166' }}>No requests match your current filters.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ background: '#f8f4ee', borderBottom: '1px solid #e2e6da', color: '#657166', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Request # / Type</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Scope / City</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Requested Item</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Facility</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Quantity</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Submitted</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map((r) => {
                  const firstItem = r.items?.[0];
                  const qty = firstItem?.quantityRequested || 1;
                  const itemLabel = r.requestType === 'BLOOD'
                    ? `${firstItem?.bloodGroup || 'Blood'} (${firstItem?.bloodComponentName || firstItem?.bloodComponentCode || 'Units'})`
                    : `${firstItem?.medicineName || 'Medicine'} (${firstItem?.medicineStrength || ''})`;
                  const canCancel = ['PENDING', 'APPROVED', 'RESERVED'].includes(r.status);

                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid #f2f5ef' }}>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <span style={{ display: 'inline-block', padding: '0.15rem 0.4rem', borderRadius: '0.2rem', fontSize: '0.7rem', fontWeight: 700, background: r.requestType === 'BLOOD' ? '#f8dcd1' : '#daebe3', color: r.requestType === 'BLOOD' ? '#8c3a27' : '#2e6e7b', marginRight: '0.4rem' }}>
                          {r.requestType}
                        </span>
                        <code style={{ fontSize: '0.75rem', color: '#535f56' }}>{r.requestNumber || r.id.substring(0, 8)}</code>
                      </td>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <span style={{ display: 'inline-block', padding: '0.15rem 0.45rem', borderRadius: '0.25rem', fontSize: '0.7rem', fontWeight: 700, background: r.requestScope === 'NATIONWIDE' ? '#e4f2f5' : '#e4f2f5', color: r.requestScope === 'NATIONWIDE' ? '#2e6e7b' : '#2e6e7b' }}>
                          {r.requestScope || 'LOCAL'}
                        </span>
                        <div style={{ fontSize: '0.75rem', color: '#657166', marginTop: '0.15rem' }}>
                          {r.requesterCity || r.facilityCity || '—'}
                        </div>
                      </td>
                      <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#2c3530' }}>{itemLabel}</td>
                      <td style={{ padding: '0.85rem 1rem', color: '#434e46' }}>{r.facilityName || r.facilityId.substring(0, 8)}</td>
                      <td style={{ padding: '0.85rem 1rem', color: '#434e46' }}>{qty} units</td>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <span style={{ display: 'inline-block', padding: '0.2rem 0.5rem', borderRadius: '0.25rem', fontSize: '0.7rem', fontWeight: 700, background: r.status === 'FULFILLED' ? '#d3e6d5' : r.status === 'PENDING' ? '#fdf3e6' : r.status === 'APPROVED' ? '#daebe3' : '#f2f5ef', color: r.status === 'FULFILLED' ? '#3e6648' : r.status === 'PENDING' ? '#7c5a25' : r.status === 'APPROVED' ? '#48524a' : '#535f56' }}>
                          {r.status}
                        </span>
                      </td>
                      <td style={{ padding: '0.85rem 1rem', color: '#657166', fontSize: '0.8rem' }}>{new Date(r.createdAt).toLocaleDateString()}</td>
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.45rem' }}>
                          <button onClick={() => void openDetails(r)} style={{ padding: '0.35rem 0.65rem', borderRadius: '0.25rem', background: '#f8f4ee', border: '1px solid #cfd6c4', color: '#657166', fontWeight: 600, fontSize: '0.75rem', cursor: 'pointer' }}>
                            Details
                          </button>
                          {canCancel && (
                            <button onClick={() => { setCancelModalReq(r); setCancelReason(''); setCancelError(null); }} style={{ padding: '0.35rem 0.65rem', borderRadius: '0.25rem', background: '#fbeae3', border: '1px solid #f3c3b2', color: '#b8503a', fontWeight: 600, fontSize: '0.75rem', cursor: 'pointer' }}>
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* Request Details Modal */}
      {detailReq && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(44, 53, 48, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ background: '#ffffff', borderRadius: '0.75rem', maxWidth: '580px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem', position: 'relative' }}>
            <button onClick={() => setDetailReq(null)} aria-label="Close modal" style={{ position: 'absolute', top: '1rem', right: '1rem', border: 'none', background: 'transparent', cursor: 'pointer', color: '#657166' }}>
              <X size={20} />
            </button>

            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#2c3530', margin: '0 0 0.75rem' }}>
              Request Details — {detailReq.requestNumber || detailReq.id.substring(0, 8)}
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem', fontSize: '0.85rem' }}>
              <div><span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Facility</span><strong>{detailReq.facilityName || detailReq.facilityId}</strong></div>
              <div><span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Status</span><strong>{detailReq.status}</strong></div>
              <div><span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Scope</span><strong>{detailReq.requestScope || 'LOCAL'}</strong></div>
              <div><span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>City</span><strong>{detailReq.requesterCity || detailReq.facilityCity || '—'}</strong></div>
              <div><span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Urgency</span><strong>{detailReq.urgency}</strong></div>
              <div><span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Submitted</span><span>{new Date(detailReq.createdAt).toLocaleString()}</span></div>
            </div>

            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.5rem' }}>Status Timeline</h3>
            {loadingDetail ? (
              <div style={{ fontSize: '0.8rem', color: '#657166', marginBottom: '1rem' }}>Loading timeline...</div>
            ) : detailReq.statusHistory && detailReq.statusHistory.length > 0 ? (
              <div style={{ border: '1px solid #e2e6da', borderRadius: '0.375rem', padding: '0.75rem', marginBottom: '1rem' }}>
                {detailReq.statusHistory.map((h) => (
                  <div key={h.id} style={{ fontSize: '0.8rem', padding: '0.3rem 0', borderBottom: '1px solid #f2f5ef' }}>
                    <strong>{h.toStatus}</strong> <span style={{ color: '#949e95' }}>• {new Date(h.createdAt).toLocaleString()}</span>
                    {h.notes && <div style={{ color: '#535f56', fontSize: '0.75rem' }}>{h.notes}</div>}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '0.8rem', color: '#657166', marginBottom: '1rem' }}>Current status: {detailReq.status}</div>
            )}

            <button onClick={() => setDetailReq(null)} style={{ padding: '0.5rem 1rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', background: '#f8f4ee', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
              Close
            </button>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelModalReq && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(44, 53, 48, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ background: '#ffffff', borderRadius: '0.75rem', maxWidth: '480px', width: '100%', padding: '1.5rem', position: 'relative' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#2c3530', margin: '0 0 0.5rem' }}>Confirm Request Cancellation</h2>
            <p style={{ fontSize: '0.85rem', color: '#657166', margin: '0 0 1rem' }}>
              Are you sure you want to cancel this request? Any reserved stock will be released.
            </p>
            {cancelError && <div style={{ padding: '0.75rem', borderRadius: '0.375rem', background: '#fbeae3', color: '#b8503a', fontSize: '0.85rem', marginBottom: '1rem' }}>{cancelError}</div>}
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional reason for cancellation..."
              rows={3}
              style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', marginBottom: '1rem' }}
            />
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button onClick={() => void handleConfirmCancel()} disabled={cancelLoading} style={{ flex: 1, padding: '0.6rem', borderRadius: '0.375rem', border: 'none', background: '#b8503a', color: '#ffffff', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
                {cancelLoading ? 'Cancelling...' : 'Yes, Cancel Request'}
              </button>
              <button onClick={() => setCancelModalReq(null)} style={{ padding: '0.6rem 1rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', background: '#ffffff', color: '#535f56', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
                Keep Request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
