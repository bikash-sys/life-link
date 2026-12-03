import React, { useState, useEffect } from 'react';
import { AppNavbar } from '../../components/common/AppNavbar';
import { apiClient } from '../../api/client';
import { RequestRecord, RequestStatus, RequestType, UrgencyLevel } from '../../types/api';
import { Search, RefreshCw, X } from 'lucide-react';

export const AdminRequestsPage: React.FC = () => {
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<RequestType | ''>('');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyLevel | ''>('');
  const [dateFilter, setDateFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Detail & action modal
  const [selectedReq, setSelectedReq] = useState<RequestRecord | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listAllAdminRequests({
        status: statusFilter,
        requestType: typeFilter,
        urgency: urgencyFilter,
        search: search.trim() || undefined,
        date: dateFilter || undefined,
        sortBy,
        sortOrder,
        limit: 100,
      });
      setRequests(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRequests();
  }, [statusFilter, typeFilter, urgencyFilter, dateFilter, sortBy, sortOrder]);

  const openRequestDetail = async (r: RequestRecord) => {
    setSelectedReq(r);
    setAdminNotes('');
    setActionError(null);
    setLoadingDetail(true);
    try {
      const full = await apiClient.getAdminRequestById(r.id);
      setSelectedReq(full);
    } catch {
      // Keep summary record if detail fetch fails
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleAdminAction = async (action: 'approve' | 'reject' | 'cancel') => {
    if (!selectedReq) return;
    setActionLoading(true);
    setActionError(null);
    try {
      if (action === 'approve') {
        await apiClient.adminApproveRequest(selectedReq.id, adminNotes);
      } else if (action === 'reject') {
        await apiClient.adminRejectRequest(selectedReq.id, adminNotes);
      } else {
        await apiClient.adminCancelRequest(selectedReq.id, adminNotes);
      }
      setSelectedReq(null);
      setAdminNotes('');
      await loadRequests();
    } catch (err: any) {
      setActionError(err.message || `Failed to ${action} request`);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: 0 }}>All Platform Requests</h1>
            <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              View, search, and oversee every blood and medicine request across all users and facilities.
            </p>
          </div>
          <button
            onClick={() => void loadRequests()}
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

        {/* Search & Filters */}
        <div style={{ background: '#ffffff', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #e2e6da', marginBottom: '1.5rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadRequests();
            }}
            style={{ display: 'flex', flex: 1, minWidth: '240px', gap: '0.5rem' }}
          >
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#949e95' }} />
              <input
                type="text"
                aria-label="Search requests"
                placeholder="Search ID, requester, hospital, blood group, medicine..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: '100%', padding: '0.5rem 0.75rem 0.5rem 2.25rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem' }}
              />
            </div>
            <button type="submit" style={{ padding: '0.5rem 0.9rem', borderRadius: '0.375rem', background: '#657166', color: '#fff', border: 'none', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
              Search
            </button>
          </form>

          <div>
            <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#657166', display: 'block', marginBottom: '0.2rem' }}>Type</label>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} style={{ padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.83rem', background: '#ffffff' }}>
              <option value="">All Types</option>
              <option value="BLOOD">Blood</option>
              <option value="MEDICINE">Medicine</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#657166', display: 'block', marginBottom: '0.2rem' }}>Status</label>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} style={{ padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.83rem', background: '#ffffff' }}>
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="RESERVED">Reserved</option>
              <option value="FULFILLED">Fulfilled</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#657166', display: 'block', marginBottom: '0.2rem' }}>Urgency</label>
            <select value={urgencyFilter} onChange={(e) => setUrgencyFilter(e.target.value as any)} style={{ padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.83rem', background: '#ffffff' }}>
              <option value="">All Urgencies</option>
              <option value="NORMAL">Normal</option>
              <option value="URGENT">Urgent</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#657166', display: 'block', marginBottom: '0.2rem' }}>Date</label>
            <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} style={{ padding: '0.46rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.83rem' }} />
          </div>

          <div>
            <label style={{ fontSize: '0.72rem', fontWeight: 600, color: '#657166', display: 'block', marginBottom: '0.2rem' }}>Sort</label>
            <select
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [by, ord] = e.target.value.split(':');
                setSortBy(by);
                setSortOrder(ord as 'asc' | 'desc');
              }}
              style={{ padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.83rem', background: '#ffffff' }}
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="urgency:desc">Urgency (High-Low)</option>
              <option value="status:asc">Status (A-Z)</option>
            </select>
          </div>
        </div>

        {error && (
          <div style={{ padding: '1rem', borderRadius: '0.5rem', background: '#fbeae3', border: '1px solid #f3c3b2', color: '#b8503a', marginBottom: '1.5rem' }}>
            {error}
          </div>
        )}

        {/* Requests Table */}
        <div style={{ background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#657166' }}>Loading requests...</div>
          ) : requests.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#657166' }}>No requests found for current filters.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#f8f4ee', borderBottom: '1px solid #e2e6da', color: '#657166', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Request / Type</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Requester</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Facility</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Item & Qty</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Urgency</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Created</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => {
                  const firstItem = r.items?.[0];
                  const qty = firstItem?.quantityRequested || 0;
                  const itemLabel = r.requestType === 'BLOOD'
                    ? `${firstItem?.bloodGroup || 'Blood'} (${firstItem?.bloodComponentName || firstItem?.bloodComponentCode || 'Units'})`
                    : `${firstItem?.medicineName || 'Medicine'} (${firstItem?.medicineStrength || ''})`;

                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid #f2f5ef' }}>
                      <td style={{ padding: '0.8rem 1rem' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.15rem 0.4rem',
                            borderRadius: '0.2rem',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            background: r.requestType === 'BLOOD' ? '#f8dcd1' : '#daebe3',
                            color: r.requestType === 'BLOOD' ? '#8c3a27' : '#2e6e7b',
                            marginRight: '0.4rem',
                          }}
                        >
                          {r.requestType}
                        </span>
                        <code style={{ fontSize: '0.75rem', color: '#535f56' }}>{r.requestNumber || r.id.substring(0, 8)}</code>
                      </td>
                      <td style={{ padding: '0.8rem 1rem' }}>
                        <div style={{ fontWeight: 600 }}>{r.requesterName || 'User'}</div>
                        <div style={{ fontSize: '0.72rem', color: '#657166' }}>{r.requesterEmail || r.requesterId.substring(0, 8)}</div>
                      </td>
                      <td style={{ padding: '0.8rem 1rem', color: '#434e46' }}>
                        {r.facilityName || r.facilityId.substring(0, 8)}
                      </td>
                      <td style={{ padding: '0.8rem 1rem' }}>
                        <div style={{ fontWeight: 600 }}>{itemLabel}</div>
                        <div style={{ fontSize: '0.75rem', color: '#657166' }}>{qty} units</div>
                      </td>
                      <td style={{ padding: '0.8rem 1rem' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.15rem 0.4rem',
                            borderRadius: '0.2rem',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            background: r.urgency === 'CRITICAL' ? '#f8dcd1' : r.urgency === 'URGENT' ? '#fde8d3' : '#f2f5ef',
                            color: r.urgency === 'CRITICAL' ? '#9f432f' : r.urgency === 'URGENT' ? '#b5603a' : '#535f56',
                          }}
                        >
                          {r.urgency}
                        </span>
                      </td>
                      <td style={{ padding: '0.8rem 1rem' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.25rem',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            background: r.status === 'FULFILLED' ? '#d3e6d5' : r.status === 'PENDING' ? '#fdf3e6' : r.status === 'APPROVED' ? '#daebe3' : '#f2f5ef',
                            color: r.status === 'FULFILLED' ? '#3e6648' : r.status === 'PENDING' ? '#7c5a25' : r.status === 'APPROVED' ? '#48524a' : '#535f56',
                          }}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td style={{ padding: '0.8rem 1rem', color: '#657166', fontSize: '0.78rem' }}>
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td style={{ padding: '0.8rem 1rem', textAlign: 'right' }}>
                        <button
                          onClick={() => void openRequestDetail(r)}
                          style={{
                            padding: '0.35rem 0.65rem',
                            borderRadius: '0.25rem',
                            background: '#f8f4ee',
                            border: '1px solid #cfd6c4',
                            color: '#657166',
                            fontWeight: 600,
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* Admin Request Detail & Action Modal */}
      {selectedReq && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(44, 53, 48, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ background: '#ffffff', borderRadius: '0.75rem', maxWidth: '660px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem', position: 'relative' }}>
            <button onClick={() => setSelectedReq(null)} aria-label="Close modal" style={{ position: 'absolute', top: '1rem', right: '1rem', border: 'none', background: 'transparent', cursor: 'pointer', color: '#657166' }}>
              <X size={20} />
            </button>

            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#2c3530', margin: '0 0 0.75rem' }}>
              Request Details — {selectedReq.requestNumber || selectedReq.id.substring(0, 8)}
            </h2>

            {actionError && (
              <div style={{ padding: '0.75rem', borderRadius: '0.375rem', background: '#fbeae3', color: '#b8503a', fontSize: '0.85rem', marginBottom: '1rem' }}>
                {actionError}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem', fontSize: '0.85rem' }}>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Requester</span>
                <strong>{selectedReq.requesterName || '—'}</strong>
                <div style={{ fontSize: '0.75rem', color: '#657166' }}>{selectedReq.requesterEmail || selectedReq.requesterId}</div>
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Selected Facility</span>
                <strong>{selectedReq.facilityName || selectedReq.facilityId}</strong>
                {selectedReq.facilityCity && <div style={{ fontSize: '0.75rem', color: '#657166' }}>{selectedReq.facilityCity}</div>}
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Type & Urgency</span>
                <strong>{selectedReq.requestType} — {selectedReq.urgency}</strong>
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Current Status</span>
                <strong>{selectedReq.status}</strong>
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Created At</span>
                <span>{new Date(selectedReq.createdAt).toLocaleString()}</span>
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Last Updated</span>
                <span>{new Date(selectedReq.updatedAt).toLocaleString()}</span>
              </div>
            </div>

            {selectedReq.clinicalNotes && (
              <div style={{ marginBottom: '1rem', padding: '0.75rem', background: '#f8f4ee', borderRadius: '0.375rem', fontSize: '0.85rem' }}>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Clinical Notes</span>
                {selectedReq.clinicalNotes}
              </div>
            )}

            {/* Status History Timeline */}
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#2c3530', marginBottom: '0.5rem' }}>Status History</h3>
            {loadingDetail ? (
              <div style={{ fontSize: '0.8rem', color: '#657166', marginBottom: '1rem' }}>Loading timeline...</div>
            ) : selectedReq.statusHistory && selectedReq.statusHistory.length > 0 ? (
              <div style={{ border: '1px solid #e2e6da', borderRadius: '0.375rem', padding: '0.75rem', marginBottom: '1rem', maxHeight: '150px', overflowY: 'auto' }}>
                {selectedReq.statusHistory.map((h) => (
                  <div key={h.id} style={{ fontSize: '0.8rem', padding: '0.3rem 0', borderBottom: '1px solid #f2f5ef' }}>
                    <strong>{h.toStatus}</strong>
                    {h.fromStatus && <span style={{ color: '#657166' }}> (from {h.fromStatus})</span>}
                    <span style={{ color: '#949e95', marginLeft: '0.5rem' }}>{new Date(h.createdAt).toLocaleString()}</span>
                    {h.notes && <div style={{ color: '#535f56', fontSize: '0.75rem' }}>{h.notes}</div>}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '0.8rem', color: '#657166', marginBottom: '1rem' }}>No status history recorded.</div>
            )}

            {/* Fulfilment Transactions */}
            {selectedReq.transactions && selectedReq.transactions.length > 0 && (
              <div style={{ marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#2c3530', marginBottom: '0.5rem' }}>Fulfilment Details</h3>
                <div style={{ border: '1px solid #d3e6d5', background: '#e5f0e6', borderRadius: '0.375rem', padding: '0.75rem', fontSize: '0.8rem' }}>
                  {selectedReq.transactions.map((t) => (
                    <div key={t.id} style={{ marginBottom: '0.25rem' }}>
                      Fulfilled <strong>{t.quantityFulfilled}</strong> units from batch <code>{t.batchNumber || t.batchId}</code> on {new Date(t.createdAt).toLocaleString()}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#434e46', marginBottom: '0.35rem' }}>
                Administrative Notes / Reason
              </label>
              <textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Optional administrative notes or reason..."
                rows={2}
                style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', borderTop: '1px solid #e2e6da', paddingTop: '1rem', flexWrap: 'wrap' }}>
              {selectedReq.status === 'PENDING' && (
                <>
                  <button onClick={() => void handleAdminAction('approve')} disabled={actionLoading} style={{ flex: 1, padding: '0.55rem', borderRadius: '0.375rem', border: 'none', background: '#5c8a66', color: '#ffffff', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
                    Approve Request
                  </button>
                  <button onClick={() => void handleAdminAction('reject')} disabled={actionLoading} style={{ flex: 1, padding: '0.55rem', borderRadius: '0.375rem', border: 'none', background: '#b8503a', color: '#ffffff', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
                    Reject Request
                  </button>
                </>
              )}
              {['PENDING', 'APPROVED', 'RESERVED'].includes(selectedReq.status) && (
                <button onClick={() => void handleAdminAction('cancel')} disabled={actionLoading} style={{ padding: '0.55rem 1rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', background: '#f2f5ef', color: '#535f56', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
                  Cancel Request
                </button>
              )}
              <button onClick={() => setSelectedReq(null)} style={{ marginLeft: 'auto', padding: '0.55rem 1rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', background: '#ffffff', color: '#535f56', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
