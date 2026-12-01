import React, { useState, useEffect } from 'react';
import { X, AlertCircle, Check } from 'lucide-react';
import { BloodGroup } from '../../types';
import { BloodComponent, Facility } from '../../types/api';
import { apiClient } from '../../api/client';

interface AddBloodBatchModalProps {
  isOpen: boolean;
  facilities: Facility[];
  components: BloodComponent[];
  defaultFacilityId?: string | null;
  onClose: () => void;
  onBatchCreated: (batchNumber: string) => void;
}

export const AddBloodBatchModal: React.FC<AddBloodBatchModalProps> = ({
  isOpen,
  facilities,
  components,
  defaultFacilityId,
  onClose,
  onBatchCreated,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];

  const [facilityId, setFacilityId] = useState<string>('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O-');
  const [componentId, setComponentId] = useState<string>('');
  const [batchNumber, setBatchNumber] = useState<string>('');
  const [collectionDate, setCollectionDate] = useState<string>(todayStr);
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [totalUnits, setTotalUnits] = useState<number>(10);
  const [storageLocation, setStorageLocation] = useState<string>('Cold Vault 1 — Shelf A-01');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setApiError(null);

    if (defaultFacilityId && facilities.some((f) => f.id === defaultFacilityId)) {
      setFacilityId(defaultFacilityId);
    } else if (facilities.length > 0 && !facilityId) {
      setFacilityId(facilities[0].id);
    }

    if (components.length > 0 && !componentId) {
      setComponentId(components[0].id);
    }
  }, [isOpen, facilities, components, defaultFacilityId, facilityId, componentId]);

  useEffect(() => {
    const comp = components.find((c) => c.id === componentId);
    const shelfLifeDays = comp?.defaultShelfLifeDays || 42;
    const code = comp?.code || 'PRBC';

    const colDate = new Date(collectionDate);
    if (!isNaN(colDate.getTime())) {
      const expDate = new Date(colDate);
      expDate.setDate(expDate.getDate() + shelfLifeDays);
      setExpiryDate(expDate.toISOString().split('T')[0]);
    }

    if (!batchNumber || batchNumber.startsWith('BLD-')) {
      const randNum = Math.floor(1000 + Math.random() * 9000);
      setBatchNumber(`BLD-${new Date().getFullYear()}-${code.slice(0, 4)}-${randNum}`);
    }
  }, [componentId, collectionDate, components]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!facilityId) {
      errs.facilityId = 'Please select a registered healthcare facility';
    }
    if (!componentId) {
      errs.componentId = 'Please select a blood component type';
    }
    if (!batchNumber.trim() || batchNumber.trim().length < 2) {
      errs.batchNumber = 'Batch identifier must be at least 2 characters';
    }
    if (!collectionDate) {
      errs.collectionDate = 'Collection date is required';
    } else if (collectionDate > todayStr) {
      errs.collectionDate = 'Collection date cannot be in the future';
    }
    if (!expiryDate) {
      errs.expiryDate = 'Expiry date is required';
    } else if (collectionDate && expiryDate <= collectionDate) {
      errs.expiryDate = 'Expiry date must be strictly after collection date';
    }
    if (!totalUnits || totalUnits < 1 || !Number.isInteger(Number(totalUnits))) {
      errs.totalUnits = 'Total units must be a positive whole number';
    }
    if (!storageLocation.trim()) {
      errs.storageLocation = 'Storage location is required';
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
      const created = await apiClient.createBloodBatch({
        facilityId,
        componentId,
        bloodGroup,
        batchNumber: batchNumber.trim().toUpperCase(),
        totalUnits: Number(totalUnits),
        collectionDate,
        expiryDate,
        storageLocation: storageLocation.trim(),
      });
      onBatchCreated(created.batchNumber);
      onClose();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to save blood batch to database');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCompObj = components.find((c) => c.id === componentId);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="add-modal-title">
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="add-modal-title" className="modal-title">Add Blood Unit Batch</h2>
            <p className="modal-subtitle">Register a newly processed ABO/Rh component collection batch</p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close add batch modal"
          >
            <X size={20} />
          </button>
        </div>

        {apiError && (
          <div className="alert-error" role="alert" style={{ margin: '0 1.25rem 0.75rem' }}>
            {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="modal-form">
          <div className="form-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="field-facility" className="field-label">
              Healthcare Facility <span className="text-required">*</span>
            </label>
            <select
              id="field-facility"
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
              <span className="error-message">
                <AlertCircle size={12} /> {errors.facilityId}
              </span>
            )}
          </div>

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="field-blood-group" className="field-label">
                ABO / Rh Blood Group <span className="text-required">*</span>
              </label>
              <select
                id="field-blood-group"
                className="field-select"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
              >
                <option value="A+">A+ (A Positive)</option>
                <option value="A-">A- (A Negative)</option>
                <option value="B+">B+ (B Positive)</option>
                <option value="B-">B- (B Negative)</option>
                <option value="AB+">AB+ (AB Positive)</option>
                <option value="AB-">AB- (AB Negative)</option>
                <option value="O+">O+ (O Positive)</option>
                <option value="O-">O- (Universal Red Cell Donor)</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="field-component" className="field-label">
                Blood Component <span className="text-required">*</span>
              </label>
              <select
                id="field-component"
                className="field-select"
                value={componentId}
                onChange={(e) => setComponentId(e.target.value)}
              >
                {components.map((comp) => (
                  <option key={comp.id} value={comp.id}>
                    {comp.name} ({comp.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedCompObj && (
            <div className="component-spec-banner">
              <span className="spec-item">
                <strong>Standard Shelf Life:</strong> {selectedCompObj.defaultShelfLifeDays} days
              </span>
              <span className="spec-item">
                <strong>Cold-Chain Range:</strong> {selectedCompObj.storageTempCelsius}
              </span>
            </div>
          )}

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="field-batch-number" className="field-label">
                Batch / Donation ID <span className="text-required">*</span>
              </label>
              <input
                id="field-batch-number"
                type="text"
                className={`field-input font-mono ${errors.batchNumber ? 'field-error' : ''}`}
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="e.g. BLD-2026-PRBC-0210"
              />
              {errors.batchNumber && (
                <span className="error-message">
                  <AlertCircle size={12} /> {errors.batchNumber}
                </span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="field-units" className="field-label">
                Total Units <span className="text-required">*</span>
              </label>
              <input
                id="field-units"
                type="number"
                min="1"
                className={`field-input ${errors.totalUnits ? 'field-error' : ''}`}
                value={totalUnits}
                onChange={(e) => setTotalUnits(Number(e.target.value))}
              />
              {errors.totalUnits && (
                <span className="error-message">
                  <AlertCircle size={12} /> {errors.totalUnits}
                </span>
              )}
            </div>
          </div>

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="field-collection-date" className="field-label">
                Collection Date <span className="text-required">*</span>
              </label>
              <input
                id="field-collection-date"
                type="date"
                className={`field-input ${errors.collectionDate ? 'field-error' : ''}`}
                value={collectionDate}
                onChange={(e) => setCollectionDate(e.target.value)}
              />
              {errors.collectionDate && (
                <span className="error-message">
                  <AlertCircle size={12} /> {errors.collectionDate}
                </span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="field-expiry-date" className="field-label">
                Expiry Date <span className="text-required">*</span>
              </label>
              <input
                id="field-expiry-date"
                type="date"
                className={`field-input ${errors.expiryDate ? 'field-error' : ''}`}
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
              />
              {errors.expiryDate && (
                <span className="error-message">
                  <AlertCircle size={12} /> {errors.expiryDate}
                </span>
              )}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="field-storage-location" className="field-label">
              Storage Location <span className="text-required">*</span>
            </label>
            <input
              id="field-storage-location"
              type="text"
              className={`field-input ${errors.storageLocation ? 'field-error' : ''}`}
              value={storageLocation}
              onChange={(e) => setStorageLocation(e.target.value)}
              placeholder="e.g. Cold Vault 1 — Shelf A-01"
            />
            {errors.storageLocation && (
              <span className="error-message">
                <AlertCircle size={12} /> {errors.storageLocation}
              </span>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-modal-cancel" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary-action" disabled={submitting}>
              <Check size={16} />
              <span>{submitting ? 'Saving Batch...' : 'Save Blood Batch'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
