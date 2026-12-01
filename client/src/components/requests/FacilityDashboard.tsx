import React, { useCallback, useEffect, useState } from 'react';
import { Check, X, PackageCheck, RefreshCw } from 'lucide-react';
import { apiClient } from '../../api/client';
import {
  AuthUser,
  BloodInventoryBatch,
  Facility,
  MedicineInventoryBatch,
  RequestRecord,
  RequestStatus,
} from '../../types/api';
import { RequestStatusBadge as StatusBadge, UrgencyBadge } from '../common/StatusBadge';

interface FacilityDashboardProps {
  user: AuthUser;
}

export const FacilityDashboard: React.FC<FacilityDashboardProps> = ({ user }) => {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState(user.facilityId || '');
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Reject modal state
  const [rejectingReq, setRejectingReq] = useState<RequestRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('Insufficient stock available at this time');

  // Fulfilment panel state
  const [fulfillingReq, setFulfillingReq] = useState<RequestRecord | null>(null);
  const [bloodBatches, setBloodBatches] = useState<BloodInventoryBatch[]>([]);
  const [medBatches, setMedBatches] = useState<MedicineInventoryBatch[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [fulfilQty, setFulfilQty] = useState(1);
  const [fulfilNotes, setFulfilNotes] = useState('');
  const [submittingFulfil, setSubmittingFulfil] = useState(false);

  useEffect(() => {
    const loadFacilities = async () => {
      try {
        const list = await apiClient.listFacilities();
        setFacilities(list);
        if (!selectedFacilityId && list.length > 0) {
          setSelectedFacilityId(list[0].id);
        }
      } catch {
        // Ignore if facility list fails
      }
    };
    void loadFacilities();
  }, [selectedFacilityId]);

  const loadFacilityRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (user.role === 'ADMIN' && !selectedFacilityId) {
        const res = await apiClient.listRequests({ status: statusFilter });
        setRequests(res.data);
      } else if (selectedFacilityId) {
        const res = await apiClient.listFacilityRequests(selectedFacilityId, {
          status: statusFilter,
        });
        setRequests(res.data);
      } else {
        setRequests([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load facility requests');
    } finally {
      setLoading(false);
    }
  }, [selectedFacilityId, statusFilter, user.role]);

  useEffect(() => {
    void loadFacilityRequests();
  }, [loadFacilityRequests]);

  const handleApprove = async (req: RequestRecord) => {
    setError(null);
    setActionMsg(null);
    try {
      const updated = await apiClient.approveRequest(req.id, 'Approved via facility dashboard');
      setRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
      setActionMsg(`Request ${req.requestNumber} approved.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve request');
    }
  };

  const openRejectModal = (req: RequestRecord) => {
    setRejectingReq(req);
    setRejectReason('Insufficient stock available at this time');
    setError(null);
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingReq) return;
    if (rejectReason.trim().length < 3) {
      setError('Rejection reason must be at least 3 characters.');
      return;
    }

    setError(null);
    setActionMsg(null);
    try {
      const updated = await apiClient.rejectRequest(rejectingReq.id, rejectReason.trim());
      setRequests((prev) => prev.map((r) => (r.id === rejectingReq.id ? updated : r)));
      setActionMsg(`Request ${rejectingReq.requestNumber} rejected.`);
      setRejectingReq(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject request');
    }
  };

  const openFulfilPanel = async (req: RequestRecord) => {
    setError(null);
    setActionMsg(null);
    setFulfillingReq(req);
    const item = req.items[0];
    const remaining = Math.max(1, (item?.quantityRequested || 1) - (item?.quantityFulfilled || 0));
    setFulfilQty(remaining);
    setFulfilNotes('');
    setSelectedBatchId('');

    try {
      if (req.requestType === 'BLOOD') {
        const batches = await apiClient.listFacilityBloodInventory(req.facilityId);
        const filtered = batches.filter(
          (b) => b.availableUnits > 0 && (!item?.bloodComponentId || b.componentId === item.bloodComponentId)
        );
        setBloodBatches(filtered);
        setMedBatches([]);
        if (filtered.length > 0) setSelectedBatchId(filtered[0].id);
      } else {
        const batches = await apiClient.listFacilityMedicineInventory(req.facilityId);
        const filtered = batches.filter(
          (b) => b.availableUnits > 0 && (!item?.medicineId || b.medicineId === item.medicineId)
        );
        setMedBatches(filtered);
        setBloodBatches([]);
        if (filtered.length > 0) setSelectedBatchId(filtered[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load facility inventory batches');
    }
  };

  const handleFulfilSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fulfillingReq || !selectedBatchId) return;

    setSubmittingFulfil(true);
    setError(null);
    try {
      const updated = await apiClient.fulfilRequest(fulfillingReq.id, {
        batchId: selectedBatchId,
        quantity: fulfilQty,
        notes: fulfilNotes.trim() || undefined,
      });
      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setActionMsg(`Request ${updated.requestNumber} updated to ${updated.status}.`);
      setFulfillingReq(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fulfilment failed');
    } finally {
      setSubmittingFulfil(false);
    }
  };

  return (
    <section className="panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">
            {user.role === 'ADMIN' ? 'Admin & Facility Request Dashboard' : 'Facility Request Dashboard'}
          </h2>
          <p className="panel-subtitle">
            Review pending requests, approve or reject, and fulfil approved requests atomically from inventory.
          </p>
        </div>

        <div className="filter-row">
          {user.role === 'ADMIN' && (
            <select
              aria-label="Select facility"
              value={selectedFacilityId}
              onChange={(e) => setSelectedFacilityId(e.target.value)}
            >
              <option value="">All Facilities</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.city})
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Filter facility requests by status"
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
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => void loadFacilityRequests()}
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="alert-error" role="alert">{error}</div>}
      {actionMsg && <div className="alert-success" role="status">{actionMsg}</div>}

      {!selectedFacilityId && user.role !== 'ADMIN' ? (
        <div className="empty-state">
          Your staff account is not currently assigned to a facility.
        </div>
      ) : loading ? (
        <p className="muted-text">Loading facility requests...</p>
      ) : requests.length === 0 ? (
        <div className="empty-state">No requests found for this facility and filter.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Request #</th>
                <th>Requester</th>
                <th>Item</th>
                <th>Fulfilled / Req</th>
                <th>Urgency</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((req) => {
                const item = req.items[0];
                const isOwn = req.requesterId === user.id;
                const canFulfil = ['APPROVED', 'RESERVED', 'PARTIALLY_FULFILLED'].includes(req.status);
                return (
                  <tr key={req.id}>
                    <td className="mono-cell">{req.requestNumber}</td>
                    <td>{req.requesterName || req.requesterEmail || req.requesterId}</td>
                    <td>
                      <strong>{req.requestType}</strong>:{' '}
                      {req.requestType === 'BLOOD'
                        ? `${item?.bloodGroup || ''} ${item?.bloodComponentCode || ''}`
                        : `${item?.medicineName || ''} ${item?.medicineStrength || ''}`}
                    </td>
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
                        {req.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              className="btn-primary btn-xs"
                              disabled={isOwn}
                              title={isOwn ? 'Cannot approve your own request' : 'Approve request'}
                              onClick={() => void handleApprove(req)}
                            >
                              <Check size={13} />
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn-danger btn-xs"
                              onClick={() => openRejectModal(req)}
                            >
                              <X size={13} />
                              Reject
                            </button>
                          </>
                        )}
                        {canFulfil && (
                          <button
                            type="button"
                            className="btn-secondary btn-xs"
                            onClick={() => void openFulfilPanel(req)}
                          >
                            <PackageCheck size={13} />
                            Fulfil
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

      {fulfillingReq && (
        <div className="detail-drawer">
          <div className="panel-header-row">
            <div>
              <h3>Fulfil Request — {fulfillingReq.requestNumber}</h3>
              <p className="muted-text">
                Select an eligible non-expired inventory batch to deduct stock and record the transaction.
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={() => setFulfillingReq(null)}
            >
              Close
            </button>
          </div>

          <form onSubmit={handleFulfilSubmit} className="form-grid">
            <div className="form-field form-span-2">
              <label htmlFor="fulfil-batch">Select Eligible Batch</label>
              <select
                id="fulfil-batch"
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                required
              >
                {fulfillingReq.requestType === 'BLOOD' ? (
                  bloodBatches.length === 0 ? (
                    <option value="">No eligible blood batches available</option>
                  ) : (
                    bloodBatches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.batchNumber} — {b.bloodGroup} ({b.availableUnits} avail, exp {b.expiryDate})
                      </option>
                    ))
                  )
                ) : medBatches.length === 0 ? (
                  <option value="">No eligible medicine batches available</option>
                ) : (
                  medBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchNumber} ({b.availableUnits} avail, exp {b.expiryDate})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="fulfil-qty">Quantity to Fulfil</label>
              <input
                id="fulfil-qty"
                type="number"
                min={1}
                max={Math.max(
                  1,
                  (fulfillingReq.items[0]?.quantityRequested || 1) -
                    (fulfillingReq.items[0]?.quantityFulfilled || 0)
                )}
                value={fulfilQty}
                onChange={(e) => setFulfilQty(Number(e.target.value))}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="fulfil-notes">Fulfilment Notes (Optional)</label>
              <input
                id="fulfil-notes"
                type="text"
                value={fulfilNotes}
                onChange={(e) => setFulfilNotes(e.target.value)}
                placeholder="Cross-matched and dispatched"
              />
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn-primary"
                disabled={submittingFulfil || !selectedBatchId}
              >
                {submittingFulfil ? 'Processing Fulfilment...' : 'Confirm & Fulfil Stock'}
              </button>
            </div>
          </form>
        </div>
      )}

      {rejectingReq && (
        <div className="modal-backdrop" onClick={() => setRejectingReq(null)} role="dialog" aria-modal="true">
          <div className="modal-dialog modal-dialog-detail" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Reject Request {rejectingReq.requestNumber}</h3>
                <p className="modal-subtitle">Provide a clinical or stock reason for rejection</p>
              </div>
            </div>
            <form onSubmit={handleConfirmReject} className="modal-form">
              <div className="form-field">
                <label htmlFor="reject-reason-input" className="field-label">Rejection Reason *</label>
                <input
                  id="reject-reason-input"
                  type="text"
                  className="field-input"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  required
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-modal-cancel" onClick={() => setRejectingReq(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-danger-action">
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

