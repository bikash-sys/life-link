import React from 'react';
import { Pencil, Trash2, AlertTriangle } from 'lucide-react';
import { MedicineInventoryBatch } from '../../types/api';
import { StatusBadge } from '../common/StatusBadge';

interface MedicineBatchTableProps {
  batches: MedicineInventoryBatch[];
  canModify: boolean;
  onEditBatch: (batch: MedicineInventoryBatch) => void;
  onDeleteBatch: (batch: MedicineInventoryBatch) => void;
  onResetFilters: () => void;
}

export const MedicineBatchTable: React.FC<MedicineBatchTableProps> = ({
  batches,
  canModify,
  onEditBatch,
  onDeleteBatch,
  onResetFilters,
}) => {
  if (batches.length === 0) {
    return (
      <div className="table-empty-state" role="status">
        <div className="empty-state-icon-wrap" aria-hidden="true">
          <AlertTriangle size={24} className="empty-state-icon" />
        </div>
        <h3 className="empty-state-title">No matching medicine batches found</h3>
        <p className="empty-state-desc">
          No batches match your search, facility, or expiry status filters.
        </p>
        <button type="button" className="btn-empty-reset" onClick={onResetFilters}>
          Reset All Filters
        </button>
      </div>
    );
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const thirtyDaysAhead = new Date(today);
  thirtyDaysAhead.setDate(thirtyDaysAhead.getDate() + 30);

  return (
    <div className="table-responsive-wrapper">
      <table className="medical-table" aria-label="Medicine inventory batches">
        <thead>
          <tr>
            <th scope="col">Batch #</th>
            <th scope="col">Medicine & Strength</th>
            <th scope="col">Facility</th>
            <th scope="col">Expiry Date</th>
            <th scope="col" className="text-right">Available / Total</th>
            <th scope="col">Storage</th>
            <th scope="col">Stock Level</th>
            {canModify && <th scope="col" className="text-center">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {batches.map((batch) => {
            const expDate = new Date(batch.expiryDate);
            const isExpired = batch.status === 'EXPIRED' || expDate < today;
            const isExpiringSoon = !isExpired && expDate <= thirtyDaysAhead;
            const isLowStock = !isExpired && batch.availableUnits > 0 && batch.availableUnits < 25;

            const badgeStatus = isExpired
              ? 'Expired'
              : batch.status === 'QUARANTINED'
              ? 'Quarantined'
              : batch.availableUnits === 0
              ? 'Out of Stock'
              : isLowStock
              ? 'Low'
              : 'Available';

            return (
              <tr key={batch.id} className="table-row">
                <td>
                  <span className="batch-number font-mono">{batch.batchNumber}</span>
                </td>
                <td>
                  <div className="medicine-name-cell">
                    <span className="medicine-primary-name">{batch.medicine?.name || 'Essential Medicine'}</span>
                    <span className="medicine-dosage">
                      {batch.medicine?.genericName} · {batch.medicine?.dosageForm} ({batch.medicine?.strength})
                    </span>
                  </div>
                </td>
                <td>{batch.facilityName || 'Registered Facility'}</td>
                <td>
                  <div className="expiry-cell-wrapper">
                    <span className={`date-cell font-mono ${isExpiringSoon ? 'date-expiring-soon' : ''} ${isExpired ? 'date-expired' : ''}`}>
                      {batch.expiryDate}
                    </span>
                    {isExpiringSoon && (
                      <span className="expiry-alert-tag" title="Expires within 30 days">
                        Expiring Soon
                      </span>
                    )}
                    {isExpired && (
                      <span className="expiry-alert-tag" title="Expired batch">
                        Expired
                      </span>
                    )}
                  </div>
                </td>
                <td className="text-right">
                  <div className="quantity-cell">
                    <span className="quantity-val font-mono">
                      <strong>{batch.availableUnits}</strong>
                      <span className="quantity-slash"> / </span>
                      {batch.totalUnits}
                    </span>
                    <span className="quantity-unit">
                      {batch.reservedUnits > 0 ? `${batch.reservedUnits} reserved` : '0 reserved'}
                    </span>
                  </div>
                </td>
                <td>
                  <span className="storage-location-tag">{batch.storageLocation || 'Pharmacy Vault'}</span>
                </td>
                <td>
                  <StatusBadge status={badgeStatus} size="sm" />
                </td>
                {canModify && (
                  <td className="text-center">
                    <div className="row-actions" style={{ justifyContent: 'center' }}>
                      <button
                        type="button"
                        className="btn-action-inspect"
                        onClick={() => onEditBatch(batch)}
                        aria-label={`Edit medicine batch ${batch.batchNumber}`}
                      >
                        <Pencil size={14} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-xs"
                        onClick={() => onDeleteBatch(batch)}
                        aria-label={`Delete medicine batch ${batch.batchNumber}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
