import React, { useEffect, useState } from 'react';
import { X, Check, AlertCircle } from 'lucide-react';
import { BloodBatchItem, BatchStatus } from '../../types';
import { apiClient } from '../../api/client';

interface EditBloodBatchModalProps {
  batch: BloodBatchItem | null;
  onClose: () => void;
  onUpdated: (batchNumber: string) => void;
}

export const EditBloodBatchModal: React.FC<EditBloodBatchModalProps> = ({
  batch,
  onClose,
  onUpdated,
}) => {
  const [totalUnits, setTotalUnits] = useState<number>(0);
  const [status, setStatus] = useState<BatchStatus>('AVAILABLE');
  const [storageLocation, setStorageLocation] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (batch) {
      setTotalUnits(batch.totalUnits);
      setStatus(batch.status);
      setStorageLocation(batch.storageLocation || '');
      setNotes('');
      setError(null);
    }
  }, [batch]);

  if (!batch) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isInteger(Number(totalUnits)) || totalUnits < 0) {
      setError('Total units must be a whole number of 0 or more.');
      return;
    }
    if (totalUnits < batch.reservedUnits) {
      setError(`Total units cannot be less than reserved units (${batch.reservedUnits}).`);
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.updateBloodBatch(batch.id, {
        totalUnits: Number(totalUnits),
        status,
        storageLocation: storageLocation.trim() || null,
        notes: notes.trim() || undefined,
      });
      onUpdated(batch.batchNumber);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update blood batch.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="edit-blood-title">
      <div className="modal-dialog modal-dialog-detail" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="edit-blood-title" className="modal-title">Edit Blood Batch</h2>
            <p className="modal-subtitle font-mono">
              {batch.batchNumber} ({batch.bloodGroup} — {batch.componentCode})
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close edit modal">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && (
            <div className="alert-error" role="alert">
              <AlertCircle size={14} /> {error}
            </div>
          )}

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="edit-blood-units" className="field-label">
                Total Units (Reserved: {batch.reservedUnits})
              </label>
              <input
                id="edit-blood-units"
                type="number"
                min={batch.reservedUnits}
                className="field-input"
                value={totalUnits}
                onChange={(e) => setTotalUnits(Number(e.target.value))}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="edit-blood-status" className="field-label">
                Batch Status
              </label>
              <select
                id="edit-blood-status"
                className="field-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as BatchStatus)}
              >
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="RESERVED">RESERVED</option>
                <option value="QUARANTINED">QUARANTINED</option>
                <option value="EXPIRED">EXPIRED</option>
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="edit-blood-location" className="field-label">
              Storage Location
            </label>
            <input
              id="edit-blood-location"
              type="text"
              className="field-input"
              value={storageLocation}
              onChange={(e) => setStorageLocation(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="edit-blood-notes" className="field-label">
              Adjustment Reason / Audit Note
            </label>
            <input
              id="edit-blood-notes"
              type="text"
              className="field-input"
              placeholder="e.g. Verified physical stock count"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-modal-cancel" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary-action" disabled={submitting}>
              <Check size={16} />
              <span>{submitting ? 'Saving...' : 'Update Batch'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
