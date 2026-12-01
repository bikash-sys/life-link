import React from 'react';
import { X, Building2, MapPin, Calendar, CheckCircle2, ShieldCheck } from 'lucide-react';
import { BloodBatchItem } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { BLOOD_GROUP_THRESHOLDS } from '../../constants/blood';

interface BatchDetailModalProps {
  batch: BloodBatchItem | null;
  onClose: () => void;
}

export const BatchDetailModal: React.FC<BatchDetailModalProps> = ({ batch, onClose }) => {
  if (!batch) return null;

  // Compute days remaining until expiry
  const today = new Date('2026-11-16');
  const exp = new Date(batch.expiryDate);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const threshold = BLOOD_GROUP_THRESHOLDS[batch.bloodGroup] || 50;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="detail-modal-title">
      <div className="modal-dialog modal-dialog-detail" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div className="detail-header-left">
            <span className={`blood-group-badge size-lg blood-group-${batch.bloodGroup.replace('+', 'pos').replace('-', 'neg')}`}>
              {batch.bloodGroup}
            </span>
            <div>
              <h2 id="detail-modal-title" className="modal-title font-mono">{batch.batchNumber}</h2>
              <p className="modal-subtitle">{batch.componentName} ({batch.componentCode})</p>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close batch details"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-detail-body">
          {/* Key Metric Strip */}
          <div className="detail-metric-grid">
            <div className="detail-metric-box">
              <span className="box-label">Available Units</span>
              <span className="box-val font-mono">{batch.availableUnits}</span>
              <span className="box-sub">Ready for dispatch</span>
            </div>
            <div className="detail-metric-box">
              <span className="box-label">Reserved Units</span>
              <span className="box-val font-mono">{batch.reservedUnits}</span>
              <span className="box-sub">Clinical cross-matches</span>
            </div>
            <div className="detail-metric-box">
              <span className="box-label">Total Processed</span>
              <span className="box-val font-mono">{batch.totalUnits}</span>
              <span className="box-sub">Whole batch volume</span>
            </div>
            <div className="detail-metric-box">
              <span className="box-label">Stock Status</span>
              <div style={{ marginTop: '0.25rem' }}>
                <StatusBadge status={batch.healthStatus} size="sm" />
              </div>
              <span className="box-sub">Safe baseline: {threshold}u</span>
            </div>
          </div>

          {/* Details Specification Table */}
          <div className="detail-specs-table">
            <div className="spec-row">
              <span className="spec-label">
                <Calendar size={14} /> Collection Date:
              </span>
              <span className="spec-val font-mono">{batch.collectionDate}</span>
            </div>
            <div className="spec-row">
              <span className="spec-label">
                <Calendar size={14} /> Expiration Date:
              </span>
              <span className="spec-val font-mono">
                {batch.expiryDate}{' '}
                <span className={`spec-badge ${diffDays <= 7 ? 'badge-warn' : 'badge-ok'}`}>
                  {diffDays > 0 ? `${diffDays} days remaining` : 'Expired'}
                </span>
              </span>
            </div>
            <div className="spec-row">
              <span className="spec-label">
                <MapPin size={14} /> Storage Location:
              </span>
              <span className="spec-val">{batch.storageLocation}</span>
            </div>
            <div className="spec-row">
              <span className="spec-label">
                <Building2 size={14} /> Facility:
              </span>
              <span className="spec-val">{batch.facilityName}</span>
            </div>
            <div className="spec-row">
              <span className="spec-label">
                <ShieldCheck size={14} /> Cold-Chain Protocol:
              </span>
              <span className="spec-val">
                {batch.componentCode === 'PLT'
                  ? 'Continuous 20°C - 24°C gentle agitation'
                  : batch.componentCode === 'FFP' || batch.componentCode === 'CRYO'
                  ? 'Deep-freeze ≤ -18°C verified'
                  : 'Refrigerated 2°C - 6°C cold room verified'}
              </span>
            </div>
            {batch.notes && (
              <div className="spec-row">
                <span className="spec-label">
                  <CheckCircle2 size={14} /> Clinical Notes:
                </span>
                <span className="spec-val">{batch.notes}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button
            type="button"
            className="btn-modal-cancel"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
