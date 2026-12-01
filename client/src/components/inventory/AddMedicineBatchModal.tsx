import React, { useEffect, useState } from 'react';
import { X, Check, AlertCircle } from 'lucide-react';
import { Facility, Medicine } from '../../types/api';
import { apiClient } from '../../api/client';

interface AddMedicineBatchModalProps {
  isOpen: boolean;
  facilities: Facility[];
  medicines: Medicine[];
  defaultFacilityId?: string | null;
  onClose: () => void;
  onBatchCreated: (batchNumber: string) => void;
}

export const AddMedicineBatchModal: React.FC<AddMedicineBatchModalProps> = ({
  isOpen,
  facilities,
  medicines,
  defaultFacilityId,
  onClose,
  onBatchCreated,
}) => {
  const defaultExp = new Date();
  defaultExp.setMonth(defaultExp.getMonth() + 6);

  const [facilityId, setFacilityId] = useState('');
  const [medicineId, setMedicineId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [totalUnits, setTotalUnits] = useState(50);
  const [expiryDate, setExpiryDate] = useState(defaultExp.toISOString().split('T')[0]);
  const [storageLocation, setStorageLocation] = useState('Pharmacy Shelf A-01');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setApiError(null);
    if (defaultFacilityId && facilities.some((f) => f.id === defaultFacilityId)) {
      setFacilityId(defaultFacilityId);
    } else if (facilities.length > 0 && !facilityId) {
      setFacilityId(facilities[0].id);
    }
    if (medicines.length > 0 && !medicineId) {
      setMedicineId(medicines[0].id);
    }
    if (!batchNumber) {
      setBatchNumber(`MED-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    }
  }, [isOpen, facilities, medicines, defaultFacilityId, facilityId, medicineId, batchNumber]);

  if (!isOpen) return null;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!facilityId) errs.facilityId = 'Please select a facility';
    if (!medicineId) errs.medicineId = 'Please select a medicine';
    if (!batchNumber.trim() || batchNumber.trim().length < 2) {
      errs.batchNumber = 'Batch number must be at least 2 characters';
    }
    if (!totalUnits || totalUnits < 1 || !Number.isInteger(Number(totalUnits))) {
      errs.totalUnits = 'Quantity must be a positive whole number';
    }
    if (!expiryDate) {
      errs.expiryDate = 'Expiry date is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const created = await apiClient.createMedicineBatch({
        facilityId,
        medicineId,
        batchNumber: batchNumber.trim().toUpperCase(),
        totalUnits: Number(totalUnits),
        expiryDate,
        storageLocation: storageLocation.trim() || undefined,
      });
      setBatchNumber('');
      onBatchCreated(created.batchNumber);
      onClose();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to save medicine batch');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="add-med-modal-title">
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="add-med-modal-title" className="modal-title">Add Medicine Inventory Batch</h2>
            <p className="modal-subtitle">Register essential pharmaceutical stock at a facility</p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        {apiError && (
          <div className="alert-error" role="alert" style={{ margin: '0 1.25rem 0.75rem' }}>
            {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="modal-form">
          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="med-facility" className="field-label">
                Facility <span className="text-required">*</span>
              </label>
              <select
                id="med-facility"
                className="field-select"
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
              >
                <option value="">Select facility...</option>
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.city})
                  </option>
                ))}
              </select>
              {errors.facilityId && (
                <span className="error-message"><AlertCircle size={12} /> {errors.facilityId}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="med-catalog-item" className="field-label">
                Medicine Formulation <span className="text-required">*</span>
              </label>
              <select
                id="med-catalog-item"
                className="field-select"
                value={medicineId}
                onChange={(e) => setMedicineId(e.target.value)}
              >
                <option value="">Select medicine...</option>
                {medicines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.strength})
                  </option>
                ))}
              </select>
              {errors.medicineId && (
                <span className="error-message"><AlertCircle size={12} /> {errors.medicineId}</span>
              )}
            </div>
          </div>

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="med-batch-num" className="field-label">
                Batch Number <span className="text-required">*</span>
              </label>
              <input
                id="med-batch-num"
                type="text"
                className={`field-input font-mono ${errors.batchNumber ? 'field-error' : ''}`}
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
              />
              {errors.batchNumber && (
                <span className="error-message"><AlertCircle size={12} /> {errors.batchNumber}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="med-total-units" className="field-label">
                Total Units <span className="text-required">*</span>
              </label>
              <input
                id="med-total-units"
                type="number"
                min="1"
                className={`field-input ${errors.totalUnits ? 'field-error' : ''}`}
                value={totalUnits}
                onChange={(e) => setTotalUnits(Number(e.target.value))}
              />
              {errors.totalUnits && (
                <span className="error-message"><AlertCircle size={12} /> {errors.totalUnits}</span>
              )}
            </div>
          </div>

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="med-expiry" className="field-label">
                Expiry Date <span className="text-required">*</span>
              </label>
              <input
                id="med-expiry"
                type="date"
                className={`field-input ${errors.expiryDate ? 'field-error' : ''}`}
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
              />
              {errors.expiryDate && (
                <span className="error-message"><AlertCircle size={12} /> {errors.expiryDate}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="med-storage" className="field-label">
                Storage Location
              </label>
              <input
                id="med-storage"
                type="text"
                className="field-input"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-modal-cancel" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary-action" disabled={submitting}>
              <Check size={16} />
              <span>{submitting ? 'Saving...' : 'Save Medicine Batch'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
