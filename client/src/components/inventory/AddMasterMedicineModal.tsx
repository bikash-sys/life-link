import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { apiClient } from '../../api/client';

interface AddMasterMedicineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (name: string) => void;
}

export const AddMasterMedicineModal: React.FC<AddMasterMedicineModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const [name, setName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [dosageForm, setDosageForm] = useState<'TABLET' | 'CAPSULE' | 'INJECTION' | 'SYRUP' | 'VIAL' | 'IV_INFUSION'>('TABLET');
  const [strength, setStrength] = useState('');
  const [category, setCategory] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2 || genericName.trim().length < 2 || !strength.trim()) {
      setError('Medicine name, generic name, and strength are required.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiClient.createMedicine({
        name: name.trim(),
        genericName: genericName.trim(),
        dosageForm,
        strength: strength.trim(),
        category: category.trim() || undefined,
        manufacturer: manufacturer.trim() || undefined,
      });
      setName('');
      setGenericName('');
      setStrength('');
      setCategory('');
      setManufacturer('');
      onCreated(created.name);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create medicine catalog item');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="add-master-med-title">
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="add-master-med-title" className="modal-title">Add Master Medicine</h2>
            <p className="modal-subtitle">Register a new pharmaceutical formulation in the central catalog</p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && <div className="alert-error" role="alert">{error}</div>}

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="master-med-name" className="field-label">Trade / Brand Name *</label>
              <input
                id="master-med-name"
                type="text"
                className="field-input"
                placeholder="e.g. Ceftriaxone 1g"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="master-med-generic" className="field-label">Generic Name *</label>
              <input
                id="master-med-generic"
                type="text"
                className="field-input"
                placeholder="e.g. Ceftriaxone Sodium"
                value={genericName}
                onChange={(e) => setGenericName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="master-med-form" className="field-label">Dosage Form *</label>
              <select
                id="master-med-form"
                className="field-select"
                value={dosageForm}
                onChange={(e) => setDosageForm(e.target.value as any)}
              >
                <option value="TABLET">TABLET</option>
                <option value="CAPSULE">CAPSULE</option>
                <option value="INJECTION">INJECTION</option>
                <option value="SYRUP">SYRUP</option>
                <option value="VIAL">VIAL</option>
                <option value="IV_INFUSION">IV_INFUSION</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="master-med-strength" className="field-label">Strength *</label>
              <input
                id="master-med-strength"
                type="text"
                className="field-input"
                placeholder="e.g. 1 g / 10 mL"
                value={strength}
                onChange={(e) => setStrength(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="master-med-category" className="field-label">Therapeutic Category</label>
              <input
                id="master-med-category"
                type="text"
                className="field-input"
                placeholder="e.g. Antibiotic"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="master-med-mfg" className="field-label">Manufacturer</label>
              <input
                id="master-med-mfg"
                type="text"
                className="field-input"
                placeholder="e.g. Roche"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-modal-cancel" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary-action" disabled={submitting}>
              <Check size={16} />
              <span>{submitting ? 'Saving...' : 'Create Medicine'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
