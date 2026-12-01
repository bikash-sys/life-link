import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Eye, XCircle, Clock } from 'lucide-react';
import { apiClient } from '../../api/client';
import { RequestRecord, RequestStatus, RequestType } from '../../types/api';
import { RequestStatusBadge as StatusBadge, UrgencyBadge } from '../common/StatusBadge';
import { ConfirmModal } from '../common/ConfirmModal';

interface MyRequestsViewProps {
  refreshTrigger: number;
}

export const MyRequestsView: React.FC<MyRequestsViewProps> = ({ refreshTrigger }) => {
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<RequestRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<RequestType | ''>('');
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<RequestRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listRequests({
        scope: 'mine',
        status: statusFilter,
        requestType: typeFilter,
      });
      setRequests(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your requests');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests, refreshTrigger]);

  const handleInspect = async (id: string) => {
    setError(null);
    try {
      const detail = await apiClient.getRequestById(id);
      setSelectedRequest(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load request details');
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    const req = cancelTarget;

    setActionId(req.id);
    setError(null);
    try {
      const updated = await apiClient.cancelRequest(req.id, 'Cancelled by requester');
      setRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
      if (selectedRequest?.id === req.id) {
        setSelectedRequest(updated);
      }
      setCancelTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel request');
      setCancelTarget(null);
    } finally {
      setActionId(null);
    }
  };

  return (
    <section className="panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">My Requests</h2>
          <p className="panel-subtitle">Track status, inspect audit history, or cancel active requests.</p>
        </div>
        <div className="filter-row">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as RequestStatus | '')}
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="PARTIALLY_FULFILLED">Partially Fulfilled</option>
            <option value="FULFILLED">Fulfilled</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as RequestType | '')}
          >
            <option value="">All Types</option>
            <option value="BLOOD">Blood</option>
            <option value="MEDICINE">Medicine</option>
          </select>
          <button type="button" className="btn-secondary btn-sm" onClick={() => void loadRequests()}>
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert-error" role="alert">{error}</div>}

      {loading ? (
        <p className="muted-text">Loading requests...</p>
      ) : requests.length === 0 ? (
        <div className="empty-state">No requests found matching your filters.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Request #</th>
                <th>Type & Item</th>
                <th>Facility</th>
                <th>Qty (Fulfilled/Req)</th>
                <th>Urgency</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((req) => {
                const item = req.items[0];
                const canCancel = ['PENDING', 'APPROVED', 'RESERVED'].includes(req.status);
                return (
                  <tr key={req.id}>
                    <td className="mono-cell">{req.requestNumber}</td>
                    <td>
                      <strong>{req.requestType}</strong>:{' '}
                      {req.requestType === 'BLOOD'
                        ? `${item?.bloodGroup || ''} ${item?.bloodComponentName || item?.bloodComponentCode || ''}`
                        : `${item?.medicineName || ''} ${item?.medicineStrength || ''}`}
                    </td>
                    <td>{req.facilityName || req.facilityId}</td>
                    <td>
                      {item?.quantityFulfilled ?? 0} / {item?.quantityRequested ?? 0}
                    </td>
                    <td>
                      <UrgencyBadge urgency={req.urgency} />
                    </td>
                    <td>
                      <StatusBadge status={req.status} />
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-secondary btn-xs"
                          onClick={() => void handleInspect(req.id)}
                        >
                          <Eye size={13} />
                          Details
                        </button>
                        {canCancel && (
                          <button
                            type="button"
                            className="btn-danger btn-xs"
                            disabled={actionId === req.id}
                            onClick={() => setCancelTarget(req)}
                          >
                            <XCircle size={13} />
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
        </div>
      )}

      {selectedRequest && (
        <div className="detail-drawer">
          <div className="panel-header-row">
            <div>
              <h3>Request Details — {selectedRequest.requestNumber}</h3>
              <p className="muted-text">
                Submitted {new Date(selectedRequest.createdAt).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => setSelectedRequest(null)}
            >
              Close
            </button>
          </div>

          {selectedRequest.clinicalNotes && (
            <p className="detail-note">
              <strong>Clinical Notes:</strong> {selectedRequest.clinicalNotes}
            </p>
          )}

          <div className="detail-columns">
            <div>
              <h4>Status Timeline</h4>
              <ul className="timeline-list">
                {(selectedRequest.statusHistory || []).map((h) => (
                  <li key={h.id}>
                    <Clock size={13} />
                    <span>
                      <strong>{h.toStatus}</strong>
                      {h.notes ? ` — ${h.notes}` : ''} (
                      {new Date(h.createdAt).toLocaleString()})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4>Fulfilment Transactions</h4>
              {(selectedRequest.transactions || []).length === 0 ? (
                <p className="muted-text">No fulfilment transactions recorded yet.</p>
              ) : (
                <ul className="timeline-list">
                  {(selectedRequest.transactions || []).map((tx) => (
                    <li key={tx.id}>
                      <span>
                        Batch <code>{tx.batchNumber || tx.batchId}</code>: {tx.quantityFulfilled} unit(s) (
                        {tx.status}) — {new Date(tx.createdAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(cancelTarget)}
        title="Cancel Clinical Requisition"
        message={
          cancelTarget
            ? `Are you sure you want to cancel request ${cancelTarget.requestNumber}? Any active inventory holds will be released.`
            : ''
        }
        confirmLabel="Confirm Cancellation"
        isSubmitting={Boolean(cancelTarget && actionId === cancelTarget.id)}
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setCancelTarget(null)}
      />
    </section>
  );
};

