import React, { useEffect, useState } from 'react';
import { X, Droplet, Pill } from 'lucide-react';
import { BloodInventoryBatch, Facility, MedicineInventoryBatch } from '../../types/api';
import { apiClient } from '../../api/client';

interface FacilityInventoryModalProps {
  facility: Facility | null;
  onClose: () => void;
}

export const FacilityInventoryModal: React.FC<FacilityInventoryModalProps> = ({
  facility,
  onClose,
}) => {
  const [bloodBatches, setBloodBatches] = useState<BloodInventoryBatch[]>([]);
  const [medicineBatches, setMedicineBatches] = useState<MedicineInventoryBatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!facility) return;
    setLoading(true);
    setError(null);
    Promise.all([
      apiClient.listFacilityBloodInventory(facility.id),
      apiClient.listFacilityMedicineInventory(facility.id),
    ])
      .then(([blood, med]) => {
        setBloodBatches(blood);
        setMedicineBatches(med);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load facility stock');
      })
      .finally(() => setLoading(false));
  }, [facility]);

  if (!facility) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="fac-inv-title">
      <div className="modal-dialog modal-dialog-detail" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="fac-inv-title" className="modal-title">{facility.name}</h2>
            <p className="modal-subtitle">
              {facility.facilityType.replace(/_/g, ' ')} · {facility.address}, {facility.city}, {facility.state}
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <div className="modal-detail-body">
          {error && <div className="alert-error">{error}</div>}
          {loading ? (
            <p className="muted-text">Loading facility inventory...</p>
          ) : (
            <>
              <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: '0 0 0.5rem' }}>
                <Droplet size={16} color="#dc2626" /> Available Blood Batches ({bloodBatches.length})
              </h4>
              {bloodBatches.length === 0 ? (
                <p className="muted-text" style={{ marginBottom: '1rem' }}>No available blood batches reported.</p>
              ) : (
                <ul className="timeline-list" style={{ marginBottom: '1rem' }}>
                  {bloodBatches.map((b) => (
                    <li key={b.id}>
                      <strong>{b.bloodGroup}</strong> ({b.component?.code || 'BLOOD'}) — Batch <code>{b.batchNumber}</code>: {b.availableUnits} avail (exp {b.expiryDate})
                    </li>
                  ))}
                </ul>
              )}

              <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: '0 0 0.5rem' }}>
                <Pill size={16} color="#2563eb" /> Available Medicine Batches ({medicineBatches.length})
              </h4>
              {medicineBatches.length === 0 ? (
                <p className="muted-text">No available medicine batches reported.</p>
              ) : (
                <ul className="timeline-list">
                  {medicineBatches.map((m) => (
                    <li key={m.id}>
                      <strong>{m.medicine?.name || 'Medicine'}</strong> — Batch <code>{m.batchNumber}</code>: {m.availableUnits} avail (exp {m.expiryDate})
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-modal-cancel" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
