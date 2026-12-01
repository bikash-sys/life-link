import React, { useEffect, useState } from 'react';
import { X, Check, AlertCircle } from 'lucide-react';
import { Facility } from '../../types/api';
import { apiClient } from '../../api/client';

interface FacilityFormModalProps {
  isOpen: boolean;
  editingFacility: Facility | null;
  onClose: () => void;
  onSaved: (name: string, isEdit: boolean) => void;
}

export const FacilityFormModal: React.FC<FacilityFormModalProps> = ({
  isOpen,
  editingFacility,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [facilityType, setFacilityType] = useState<'HOSPITAL' | 'BLOOD_BANK' | 'PHARMACY'>('HOSPITAL');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingFacility) {
      setName(editingFacility.name);
      setFacilityType(editingFacility.facilityType);
      setAddress(editingFacility.address);
      setCity(editingFacility.city);
      setState(editingFacility.state);
      setPostalCode(editingFacility.postalCode || '');
      setContactPhone(editingFacility.contactPhone);
      setContactEmail(editingFacility.contactEmail || '');
    } else {
      setName('');
      setFacilityType('HOSPITAL');
      setAddress('');
      setCity('');
      setState('');
      setPostalCode('');
      setContactPhone('');
      setContactEmail('');
    }
  }, [isOpen, editingFacility]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2 || address.trim().length < 3 || city.trim().length < 2 || state.trim().length < 2) {
      setError('Facility name, address, city, and state are required.');
      return;
    }
    if (contactPhone.trim().length < 7) {
      setError('Contact phone number must be at least 7 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingFacility) {
        const updated = await apiClient.updateFacility(editingFacility.id, {
          name: name.trim(),
          facilityType,
          address: address.trim(),
          city: city.trim(),
          state: state.trim(),
          postalCode: postalCode.trim() || null,
          contactPhone: contactPhone.trim(),
          contactEmail: contactEmail.trim() || null,
        });
        onSaved(updated.name, true);
      } else {
        const created = await apiClient.createFacility({
          name: name.trim(),
          facilityType,
          address: address.trim(),
          city: city.trim(),
          state: state.trim(),
          postalCode: postalCode.trim() || undefined,
          contactPhone: contactPhone.trim(),
          contactEmail: contactEmail.trim() || undefined,
        });
        onSaved(created.name, false);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save facility details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="fac-modal-title">
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="fac-modal-title" className="modal-title">
              {editingFacility ? 'Edit Facility Profile' : 'Register Healthcare Facility'}
            </h2>
            <p className="modal-subtitle">
              {editingFacility ? 'Update verified institutional details' : 'Add a hospital, blood bank, or pharmacy to the network'}
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close modal">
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
              <label htmlFor="fac-name" className="field-label">Facility Name *</label>
              <input
                id="fac-name"
                type="text"
                className="field-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="fac-type" className="field-label">Facility Type *</label>
              <select
                id="fac-type"
                className="field-select"
                value={facilityType}
                onChange={(e) => setFacilityType(e.target.value as any)}
              >
                <option value="HOSPITAL">Hospital</option>
                <option value="BLOOD_BANK">Blood Bank</option>
                <option value="PHARMACY">Pharmacy</option>
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="fac-address" className="field-label">Street Address *</label>
            <input
              id="fac-address"
              type="text"
              className="field-input"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
          </div>

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="fac-city" className="field-label">City *</label>
              <input
                id="fac-city"
                type="text"
                className="field-input"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="fac-state" className="field-label">State / Region *</label>
              <input
                id="fac-state"
                type="text"
                className="field-input"
                value={state}
                onChange={(e) => setState(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-grid-2col">
            <div className="form-field">
              <label htmlFor="fac-phone" className="field-label">Contact Phone *</label>
              <input
                id="fac-phone"
                type="tel"
                className="field-input"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="fac-email" className="field-label">Contact Email</label>
              <input
                id="fac-email"
                type="email"
                className="field-input"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-modal-cancel" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary-action" disabled={submitting}>
              <Check size={16} />
              <span>{submitting ? 'Saving...' : editingFacility ? 'Save Changes' : 'Create Facility'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
