import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, X, PackageCheck, RefreshCw, Search, ShieldCheck, Lock } from 'lucide-react';
import { apiClient } from '../api/client';
import {
  AuthUser,
  BloodGroup,
  BloodInventoryBatch,
  Facility,
  MedicineInventoryBatch,
  RequestRecord,
  RequestStatus,
  RequestType,
  UrgencyLevel,
} from '../types/api';
import { StatusBadge, UrgencyBadge } from './StatusBadge';

interface FacilityDashboardProps {
  user: AuthUser;
}

type QuickTab = 'ALL' | 'FULFILLABLE' | 'ACCEPTED_BY_US' | 'PENDING';

const BLOOD_COMPATIBILITY: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

function isDateExpired(expiryDate: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return expiryDate.slice(0, 10) < today;
}

export const FacilityDashboard: React.FC<FacilityDashboardProps> = ({ user }) => {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState(user.facilityId || '');
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<RequestType | ''>('');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyLevel | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickTab, setQuickTab] = useState<QuickTab>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Fulfilment panel state
  const [fulfillingReq, setFulfillingReq] = useState<RequestRecord | null>(null);
  const [bloodBatches, setBloodBatches] = useState<BloodInventoryBatch[]>([]);
  const [medBatches, setMedBatches] = useState<MedicineInventoryBatch[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [fulfilQty, setFulfilQty] = useState(1);
  const [fulfilNotes, setFulfilNotes] = useState('');
  const [submittingFulfil, setSubmittingFulfil] = useState(false);

  const isHospital = user.role === 'HOSPITAL';

  useEffect(() => {
    const loadFacilities = async () => {
      try {
        const list = await apiClient.listFacilities();
        setFacilities(list);
        if (!selectedFacilityId && user.role === 'FACILITY_STAFF' && list.length > 0) {
          setSelectedFacilityId(list[0].id);
        }
      } catch {
        // Ignore if facility list fails
      }
    };
    void loadFacilities();
  }, [selectedFacilityId, user.role]);

  const loadFacilityRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isHospital) {
        const res = await apiClient.listRequests({
          scope: 'all',
          status: statusFilter,
          requestType: typeFilter,
          urgency: urgencyFilter,
          search: searchQuery,
        });
        setRequests(res.data);
      } else if (user.role === 'ADMIN' && !selectedFacilityId) {
        const res = await apiClient.listRequests({
          status: statusFilter,
          requestType: typeFilter,
          urgency: urgencyFilter,
          search: searchQuery,
        });
        setRequests(res.data);
      } else if (selectedFacilityId) {
        const res = await apiClient.listFacilityRequests(selectedFacilityId, {
          status: statusFilter,
          requestType: typeFilter,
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
  }, [isHospital, searchQuery, selectedFacilityId, statusFilter, typeFilter, urgencyFilter, user.role]);

  useEffect(() => {
    void loadFacilityRequests();
  }, [loadFacilityRequests]);

  const summary = useMemo(() => {
    const activeStatuses = new Set<RequestStatus>([
      'PENDING',
      'APPROVED',
      'RESERVED',
      'PARTIALLY_FULFILLED',
    ]);
    let totalActive = 0;
    let fulfillable = 0;
    let acceptedByUs = 0;
    let acceptedByOthers = 0;

    for (const r of requests) {
      if (activeStatuses.has(r.status)) totalActive += 1;
      if (r.status === 'PENDING' && r.hospitalEligibility?.canApprove) fulfillable += 1;
      if (r.hospitalEligibility?.acceptedByThisHospital) acceptedByUs += 1;
      if (r.hospitalEligibility?.acceptedByOtherHospital) acceptedByOthers += 1;
    }
    return { totalActive, fulfillable, acceptedByUs, acceptedByOthers };
  }, [requests]);

  const visibleRequests = useMemo(() => {
    return requests.filter((r) => {
      if (quickTab === 'FULFILLABLE') {
        return r.status === 'PENDING' && Boolean(r.hospitalEligibility?.canApprove);
      }
      if (quickTab === 'ACCEPTED_BY_US') {
        return Boolean(r.hospitalEligibility?.acceptedByThisHospital);
      }
      if (quickTab === 'PENDING') {
        return r.status === 'PENDING';
      }
      return true;
    });
  }, [quickTab, requests]);

  const handleApprove = async (req: RequestRecord) => {
    setError(null);
    setActionMsg(null);
    try {
      const updated = await apiClient.approveRequest(req.id, 'Approved & stock reserved via dashboard');
      setRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
      setActionMsg(
        isHospital
          ? `Request ${req.requestNumber} accepted and inventory reserved for your hospital.`
          : `Request ${req.requestNumber} approved.`
      );
      void loadFacilityRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve request');
    }
  };

  const handleReject = async (req: RequestRecord) => {
    const promptLabel = isHospital
      ? `Enter reason for declining ${req.requestNumber} (request remains open for other hospitals):`
      : `Enter rejection reason for ${req.requestNumber}:`;
    const reason = window.prompt(promptLabel, 'Insufficient stock');
    if (reason === null) return;
    if (reason.trim().length < 3) {
      setError('Rejection reason must be at least 3 characters.');
      return;
    }

    setError(null);
    setActionMsg(null);
    try {
      const updated = await apiClient.rejectRequest(req.id, reason.trim());
      setRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
      setActionMsg(
        isHospital
          ? `Declined ${req.requestNumber}. It remains PENDING for other hospitals.`
          : `Request ${req.requestNumber} rejected.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject request');
    }
  };

  const handleCancel = async (req: RequestRecord) => {
    const reason = window.prompt(`Enter cancellation reason for ${req.requestNumber}:`, 'Cancelled by hospital');
    if (reason === null) return;
    setError(null);
    setActionMsg(null);
    try {
      const updated = await apiClient.cancelRequest(req.id, reason.trim() || 'Cancelled');
      setRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
      setActionMsg(`Request ${req.requestNumber} cancelled and reserved stock released.`);
      void loadFacilityRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel request');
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

    const targetFacilityId = isHospital && user.facilityId ? user.facilityId : req.facilityId;

    try {
      if (req.requestType === 'BLOOD') {
        const batches = await apiClient.listFacilityBloodInventory(targetFacilityId);
        const compatibleGroups = item?.bloodGroup ? BLOOD_COMPATIBILITY[item.bloodGroup] : null;
        const filtered = batches.filter(
          (b) =>
            b.totalUnits > 0 &&
            b.status === 'AVAILABLE' &&
            !isDateExpired(b.expiryDate) &&
            (!item?.bloodComponentId || b.componentId === item.bloodComponentId) &&
            (!compatibleGroups || compatibleGroups.includes(b.bloodGroup))
        );
        setBloodBatches(filtered);
        setMedBatches([]);
        if (filtered.length > 0) setSelectedBatchId(filtered[0].id);
      } else {
        const batches = await apiClient.listFacilityMedicineInventory(targetFacilityId);
        const filtered = batches.filter(
          (b) =>
            b.totalUnits > 0 &&
            b.status === 'AVAILABLE' &&
            !isDateExpired(b.expiryDate) &&
            (!item?.medicineId || b.medicineId === item.medicineId)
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
      void loadFacilityRequests();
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
            {user.role === 'ADMIN'
              ? 'Admin & Facility Request Dashboard'
              : isHospital
                ? 'Global Hospital Request Dashboard'
                : 'Facility Request Dashboard'}
          </h2>
          <p className="panel-subtitle">
            {isHospital
              ? 'View all user requests across LifeLink. You can approve and reserve requests only when your hospital holds sufficient valid, unexpired stock.'
              : 'Review pending requests, approve or reject, and fulfil approved requests atomically from inventory.'}
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => void loadFacilityRequests()}
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        <div style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Total Active Requests</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0f172a' }}>{summary.totalActive}</div>
        </div>
        <div style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
          <div style={{ fontSize: '0.75rem', color: '#166534', fontWeight: 600 }}>Fulfillable by Your Hospital</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#15803d' }}>{summary.fulfillable}</div>
        </div>
        <div style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', background: '#eff6ff', border: '1px solid #bfdbfe' }}>
          <div style={{ fontSize: '0.75rem', color: '#1e40af', fontWeight: 600 }}>Accepted by This Hospital</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#1d4ed8' }}>{summary.acceptedByUs}</div>
        </div>
        <div style={{ padding: '0.75rem 1rem', borderRadius: '0.5rem', background: '#fefce8', border: '1px solid #fde68a' }}>
          <div style={{ fontSize: '0.75rem', color: '#854d0e', fontWeight: 600 }}>Accepted by Other Hospitals</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#a16207' }}>{summary.acceptedByOthers}</div>
        </div>
      </div>

      <div className="filter-row" style={{ flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <div style={{ position: 'relative', flex: '1 1 220px', minWidth: '200px' }}>
          <Search
            size={14}
            style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
          />
          <input
            type="search"
            aria-label="Search requests"
            placeholder="Search by ID, item, city, hospital..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '100%', paddingLeft: '2rem' }}
          />
        </div>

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
          aria-label="Filter by category"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as RequestType | '')}
        >
          <option value="">All Categories</option>
          <option value="BLOOD">Blood</option>
          <option value="MEDICINE">Medicine</option>
        </select>

        <select
          aria-label="Filter by urgency"
          value={urgencyFilter}
          onChange={(e) => setUrgencyFilter(e.target.value as UrgencyLevel | '')}
        >
          <option value="">All Urgencies</option>
          <option value="CRITICAL">Critical</option>
          <option value="URGENT">Urgent</option>
          <option value="NORMAL">Normal</option>
        </select>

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
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.85rem' }}>
        {(
          [
            { key: 'ALL', label: `All (${requests.length})` },
            { key: 'FULFILLABLE', label: `Fulfillable (${summary.fulfillable})` },
            { key: 'ACCEPTED_BY_US', label: `Accepted by Us (${summary.acceptedByUs})` },
            { key: 'PENDING', label: 'Pending Only' },
          ] as Array<{ key: QuickTab; label: string }>
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            className={quickTab === t.key ? 'btn-primary btn-xs' : 'btn-secondary btn-xs'}
            onClick={() => setQuickTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="alert-error" role="alert">{error}</div>}
      {actionMsg && <div className="alert-success" role="status">{actionMsg}</div>}

      {!selectedFacilityId && user.role === 'FACILITY_STAFF' ? (
        <div className="empty-state">
          Your staff account is not currently assigned to a facility.
        </div>
      ) : loading ? (
        <p className="muted-text">Loading requests...</p>
      ) : visibleRequests.length === 0 ? (
        <div className="empty-state">No requests match the current filters.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Item &amp; Category</th>
                <th>Quantity</th>
                <th>Location</th>
                <th>Date</th>
                <th>Urgency</th>
                <th>Status &amp; Ownership</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleRequests.map((req) => {
                const item = req.items[0];
                const isOwn = req.requesterId === user.id;
                const elig = req.hospitalEligibility;
                const acceptedByUs = Boolean(
                  elig?.acceptedByThisHospital ||
                    (isHospital && user.facilityId && req.facilityId === user.facilityId && req.status !== 'PENDING')
                );
                const acceptedByOther = Boolean(elig?.acceptedByOtherHospital);
                const canFulfilStatus = ['APPROVED', 'RESERVED', 'PARTIALLY_FULFILLED'].includes(req.status);
                const canPerformFulfil = canFulfilStatus && (!isHospital || acceptedByUs);
                const approveDisabled =
                  isOwn || (isHospital && elig ? !elig.canApprove : false);

                return (
                  <tr key={req.id}>
                    <td className="mono-cell">
                      <div>{req.requestNumber}</div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {req.requesterName || 'Patient'}
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '0.12rem 0.4rem',
                          borderRadius: '0.25rem',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          marginRight: '0.35rem',
                          background: req.requestType === 'BLOOD' ? '#fee2e2' : '#dbeafe',
                          color: req.requestType === 'BLOOD' ? '#991b1b' : '#1e40af',
                        }}
                      >
                        {req.requestType}
                      </span>
                      <strong>
                        {req.requestType === 'BLOOD'
                          ? `${item?.bloodGroup || ''} ${item?.bloodComponentName || item?.bloodComponentCode || ''}`
                          : `${item?.medicineName || ''} ${item?.medicineStrength || ''}`}
                      </strong>
                    </td>
                    <td>
                      <div>
                        {item?.quantityFulfilled ?? 0} / {item?.quantityRequested ?? 0}
                      </div>
                      {isHospital && req.status === 'PENDING' && elig && (
                        <div style={{ fontSize: '0.72rem', color: elig.canApprove ? '#15803d' : '#b45309' }}>
                          Your stock: {elig.availableUnitsAtHospital}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '0.12rem 0.4rem',
                          borderRadius: '0.25rem',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          background: req.requestScope === 'NATIONWIDE' ? '#ede9fe' : '#e0f2fe',
                          color: req.requestScope === 'NATIONWIDE' ? '#5b21b6' : '#0369a1',
                        }}
                      >
                        {req.requestScope || 'LOCAL'}
                      </span>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>
                        {req.requesterCity || req.facilityCity || '—'}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                      {new Date(req.createdAt).toLocaleDateString()}
                    </td>
                    <td>
                      <UrgencyBadge urgency={req.urgency} />
                    </td>
                    <td>
                      <StatusBadge status={req.status} />
                      {acceptedByUs && req.status !== 'PENDING' && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            fontSize: '0.72rem',
                            color: '#1d4ed8',
                            fontWeight: 600,
                            marginTop: '0.2rem',
                          }}
                        >
                          <ShieldCheck size={12} /> Accepted by You
                        </div>
                      )}
                      {acceptedByOther && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            fontSize: '0.72rem',
                            color: '#92400e',
                            fontWeight: 600,
                            marginTop: '0.2rem',
                          }}
                        >
                          <Lock size={12} /> Accepted by {req.facilityName || 'Another Hospital'}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="row-actions" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          {req.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                className="btn-primary btn-xs"
                                disabled={approveDisabled}
                                title={
                                  isOwn
                                    ? 'Cannot approve your own request'
                                    : elig?.ineligibleReason || 'Approve & reserve stock'
                                }
                                onClick={() => void handleApprove(req)}
                              >
                                <Check size={13} />
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn-danger btn-xs"
                                onClick={() => void handleReject(req)}
                              >
                                <X size={13} />
                                {isHospital ? 'Decline' : 'Reject'}
                              </button>
                            </>
                          )}
                          {canPerformFulfil && (
                            <>
                              <button
                                type="button"
                                className="btn-secondary btn-xs"
                                onClick={() => void openFulfilPanel(req)}
                              >
                                <PackageCheck size={13} />
                                Fulfil
                              </button>
                              {['APPROVED', 'RESERVED'].includes(req.status) && (
                                <button
                                  type="button"
                                  className="btn-danger btn-xs"
                                  onClick={() => void handleCancel(req)}
                                >
                                  <X size={13} />
                                  Release
                                </button>
                              )}
                            </>
                          )}
                        </div>
                        {req.status === 'PENDING' && isHospital && elig && !elig.canApprove && elig.ineligibleReason && (
                          <div style={{ fontSize: '0.7rem', color: '#b45309', maxWidth: '210px' }}>
                            {elig.ineligibleReason}
                          </div>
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
                        {b.batchNumber} — {b.bloodGroup} ({b.totalUnits} total / {b.availableUnits} unreserved, exp {b.expiryDate})
                      </option>
                    ))
                  )
                ) : medBatches.length === 0 ? (
                  <option value="">No eligible medicine batches available</option>
                ) : (
                  medBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchNumber} ({b.totalUnits} total / {b.availableUnits} unreserved, exp {b.expiryDate})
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
    </section>
  );
};
