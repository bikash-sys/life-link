import React, { useState, useEffect } from 'react';
import { X, AlertCircle, ShieldAlert, Check } from 'lucide-react';
import { BloodGroup, BloodBatchItem, InventoryHealthStatus } from '../../types';
import { STANDARD_BLOOD_COMPONENTS, BLOOD_GROUP_THRESHOLDS } from '../../mock/mockData';

interface AddBloodBatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddBatch: (batch: BloodBatchItem) => void;
}

export const AddBloodBatchModal: React.FC<AddBloodBatchModalProps> = ({
  isOpen,
  onClose,
  onAddBatch,
}) => {
  // Pre-fill today's date (2026-11-16)
  const todayStr = '2026-11-16';

  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O-');
  const [componentCode, setComponentCode] = useState<string>('PRBC');
  const [batchNumber, setBatchNumber] = useState<string>('');
  const [collectionDate, setCollectionDate] = useState<string>(todayStr);
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [totalUnits, setTotalUnits] = useState<number>(10);
  const [storageLocation, setStorageLocation] = useState<string>('Cold Vault 1 — Shelf A-01');
  const [notes, setNotes] = useState<string>('');

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Auto-calculate expiry date when componentCode or collectionDate changes
  useEffect(() => {
    const comp = STANDARD_BLOOD_COMPONENTS.find((c) => c.code === componentCode);
    const shelfLifeDays = comp?.defaultShelfLifeDays || 42;

    try {
      const colDate = new Date(collectionDate);
      if (!isNaN(colDate.getTime())) {
        const expDate = new Date(colDate);
        expDate.setDate(expDate.getDate() + shelfLifeDays);
        setExpiryDate(expDate.toISOString().split('T')[0]);
      }
    } catch {
      // fallback
    }

    // Auto-suggest batch ID if empty
    if (!batchNumber || batchNumber.startsWith('BLD-2026-')) {
      const randNum = Math.floor(100 + Math.random() * 900);
      setBatchNumber(`BLD-2026-${componentCode}-${randNum}`);
    }
  }, [componentCode, collectionDate]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!batchNumber.trim()) {
      errs.batchNumber = 'Batch / Donation identifier is required';
    } else if (batchNumber.trim().length < 3) {
      errs.batchNumber = 'Batch identifier must be at least 3 characters';
    }

    if (!collectionDate) {
      errs.collectionDate = 'Collection date is required';
    } else {
      const col = new Date(collectionDate);
      const now = new Date(todayStr);
      if (col > now) {
        errs.collectionDate = 'Collection date cannot be in the future';
      }
    }

    if (!expiryDate) {
      errs.expiryDate = 'Expiry date is required';
    } else if (collectionDate && new Date(expiryDate) <= new Date(collectionDate)) {
      errs.expiryDate = 'Expiry date must be strictly after collection date';
    }

    if (!totalUnits || totalUnits < 1) {
      errs.totalUnits = 'Total units must be an integer of at least 1 unit';
    } else if (!Number.isInteger(Number(totalUnits))) {
      errs.totalUnits = 'Total units must be a whole number';
    }

    if (!storageLocation.trim()) {
      errs.storageLocation = 'Storage location is required for cold-chain audit';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const selectedComp = STANDARD_BLOOD_COMPONENTS.find((c) => c.code === componentCode);
    const threshold = BLOOD_GROUP_THRESHOLDS[bloodGroup] || 50;

    // Derive health status logically from threshold
    let derivedHealth: InventoryHealthStatus = 'Healthy';
    if (totalUnits < threshold * 0.5) {
      derivedHealth = 'Critical';
    } else if (totalUnits < threshold) {
      derivedHealth = 'Low';
    }

    const newBatch: BloodBatchItem = {
      id: `batch-user-${Date.now()}`,
      batchNumber: batchNumber.trim().toUpperCase(),
      facilityId: 'fac-001',
      facilityName: 'City Central Blood Bank',
      componentId: selectedComp?.id || 'bc-001',
      componentCode: componentCode,
      componentName: selectedComp?.name || 'Packed Red Blood Cells',
      bloodGroup: bloodGroup,
      totalUnits: Number(totalUnits),
      reservedUnits: 0,
      availableUnits: Number(totalUnits),
      collectionDate: collectionDate,
      expiryDate: expiryDate,
      storageLocation: storageLocation.trim(),
      status: 'AVAILABLE',
      healthStatus: derivedHealth,
      notes: notes.trim() || undefined,
    };

    onAddBatch(newBatch);
    onClose();
  };

  const selectedCompObj = STANDARD_BLOOD_COMPONENTS.find((c) => c.code === componentCode);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="add-modal-title">
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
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

        {/* Prototype Notice Banner */}
        <div className="prototype-notice-box" role="status">
          <ShieldAlert size={16} className="notice-icon" />
          <div className="notice-text">
            <strong>Frontend Prototype Mode:</strong> Newly added batches update local session
            memory for demonstration. Real PostgreSQL batch persistence activates in Stage 6.
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="modal-form">
          <div className="form-grid-2col">
            {/* Blood Group */}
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

            {/* Blood Component Type */}
            <div className="form-field">
              <label htmlFor="field-component" className="field-label">
                Blood Component <span className="text-required">*</span>
              </label>
              <select
                id="field-component"
                className="field-select"
                value={componentCode}
                onChange={(e) => setComponentCode(e.target.value)}
              >
                {STANDARD_BLOOD_COMPONENTS.map((comp) => (
                  <option key={comp.code} value={comp.code}>
                    {comp.name} ({comp.code}) — {comp.storageTempCelsius}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Component Info Strip */}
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
            {/* Batch ID */}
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

            {/* Total Units */}
            <div className="form-field">
              <label htmlFor="field-units" className="field-label">
                Available Units <span className="text-required">*</span>
              </label>
              <input
                id="field-units"
                type="number"
                min="1"
                step="1"
                className={`field-input font-mono ${errors.totalUnits ? 'field-error' : ''}`}
                value={totalUnits}
                onChange={(e) => setTotalUnits(parseInt(e.target.value, 10) || 0)}
              />
              {errors.totalUnits && (
                <span className="error-message">
                  <AlertCircle size={12} /> {errors.totalUnits}
                </span>
              )}
            </div>
          </div>

          <div className="form-grid-2col">
            {/* Collection Date */}
            <div className="form-field">
              <label htmlFor="field-collection-date" className="field-label">
                Collection Date <span className="text-required">*</span>
              </label>
              <input
                id="field-collection-date"
                type="date"
                className={`field-input font-mono ${errors.collectionDate ? 'field-error' : ''}`}
                value={collectionDate}
                onChange={(e) => setCollectionDate(e.target.value)}
              />
              {errors.collectionDate && (
                <span className="error-message">
                  <AlertCircle size={12} /> {errors.collectionDate}
                </span>
              )}
            </div>

            {/* Expiry Date */}
            <div className="form-field">
              <label htmlFor="field-expiry-date" className="field-label">
                Expiry Date <span className="text-required">*</span>
              </label>
              <input
                id="field-expiry-date"
                type="date"
                className={`field-input font-mono ${errors.expiryDate ? 'field-error' : ''}`}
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

          {/* Storage Location */}
          <div className="form-field">
            <label htmlFor="field-storage" className="field-label">
              Storage Location <span className="text-required">*</span>
            </label>
            <input
              id="field-storage"
              type="text"
              className={`field-input ${errors.storageLocation ? 'field-error' : ''}`}
              value={storageLocation}
              onChange={(e) => setStorageLocation(e.target.value)}
              placeholder="e.g. Cold Vault 1 — Shelf A-02 or Platelet Agitator PA-01"
            />
            {errors.storageLocation && (
              <span className="error-message">
                <AlertCircle size={12} /> {errors.storageLocation}
              </span>
            )}
          </div>

          {/* Clinical Notes */}
          <div className="form-field">
            <label htmlFor="field-notes" className="field-label">
              Clinical / Storage Notes <span className="text-optional">(Optional)</span>
            </label>
            <input
              id="field-notes"
              type="text"
              className="field-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Mobile drive batch, trauma reserved, cross-match notes..."
            />
          </div>

          {/* Modal Footer Controls */}
          <div className="modal-footer">
            <button
              type="button"
              className="btn-modal-cancel"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-modal-submit"
            >
              <Check size={16} />
              <span>Save Blood Unit</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
