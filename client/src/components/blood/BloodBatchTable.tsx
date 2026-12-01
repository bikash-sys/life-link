import React from 'react';
import { Eye, Pencil, Trash2, AlertTriangle } from 'lucide-react';
import { BloodBatchItem } from '../../types';
import { StatusBadge } from '../common/StatusBadge';

interface BloodBatchTableProps {
  batches: BloodBatchItem[];
  canModify: boolean;
  onInspectBatch: (batch: BloodBatchItem) => void;
  onEditBatch: (batch: BloodBatchItem) => void;
  onDeleteBatch: (batch: BloodBatchItem) => void;
  onResetFilters: () => void;
}

export const BloodBatchTable: React.FC<BloodBatchTableProps> = ({
  batches,
  canModify,
  onInspectBatch,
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
        <h3 className="empty-state-title">No matching blood batches found</h3>
        <p className="empty-state-desc">
          No records match your selected blood group, component filter, or search keywords.
        </p>
        <button
          type="button"
          className="btn-empty-reset"
          onClick={onResetFilters}
        >
          Reset All Filters
        </button>
      </div>
    );
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sevenDaysAhead = new Date(today);
  sevenDaysAhead.setDate(sevenDaysAhead.getDate() + 7);

  return (
    <div className="table-responsive-wrapper">
      <table className="medical-table blood-inventory-table" aria-label="Blood component inventory batches">
        <thead>
          <tr>
            <th scope="col">Batch / Donation ID</th>
            <th scope="col">ABO/Rh Group</th>
            <th scope="col">Blood Component</th>
            <th scope="col">Collection Date</th>
            <th scope="col">Expiry Date</th>
            <th scope="col" className="text-right">Available / Total</th>
            <th scope="col">Storage Location</th>
            <th scope="col">Stock Status</th>
            <th scope="col" className="text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          {batches.map((batch) => {
            const expDate = new Date(batch.expiryDate);
            const isExpiringSoon = batch.status === 'AVAILABLE' && expDate >= today && expDate <= sevenDaysAhead;
            const isExpired = batch.status === 'EXPIRED' || expDate < today;

            return (
              <tr key={batch.id} className="table-row batch-table-row">
                <td>
                  <div className="batch-id-cell">
                    <span className="batch-number font-mono">{batch.batchNumber}</span>
                    <span className="batch-facility-sub">{batch.facilityName}</span>
                  </div>
                </td>

                <td>
                  <span className={`blood-group-badge blood-group-${batch.bloodGroup.replace('+', 'pos').replace('-', 'neg')}`}>
                    {batch.bloodGroup}
                  </span>
                </td>

                <td>
                  <div className="component-cell">
                    <span className="component-primary-name">{batch.componentName}</span>
                    <span className="component-code-pill">{batch.componentCode}</span>
                  </div>
                </td>

                <td>
                  <span className="date-cell font-mono">{batch.collectionDate}</span>
                </td>

                <td>
                  <div className="expiry-cell-wrapper">
                    <span className={`date-cell font-mono ${isExpiringSoon ? 'date-expiring-soon' : ''} ${isExpired ? 'date-expired' : ''}`}>
                      {batch.expiryDate}
                    </span>
                    {isExpiringSoon && (
                      <span className="expiry-alert-tag" title="Expires within 7 days">
                        Expiring Soon
                      </span>
                    )}
                    {isExpired && (
                      <span className="expiry-alert-tag" title="Batch expired">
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
                  <span className="storage-location-tag">{batch.storageLocation || 'Cold Vault'}</span>
                </td>

                <td>
                  <StatusBadge status={isExpired ? 'Expired' : batch.healthStatus} size="sm" />
                </td>

                <td className="text-center">
                  <div className="row-actions" style={{ justifyContent: 'center' }}>
                    <button
                      type="button"
                      className="btn-action-inspect"
                      onClick={() => onInspectBatch(batch)}
                      title={`Inspect batch ${batch.batchNumber}`}
                      aria-label={`Inspect batch ${batch.batchNumber}`}
                    >
                      <Eye size={14} />
                      <span>Inspect</span>
                    </button>
                    {canModify && (
                      <>
                        <button
                          type="button"
                          className="btn-action-inspect"
                          onClick={() => onEditBatch(batch)}
                          title={`Edit stock for ${batch.batchNumber}`}
                          aria-label={`Edit batch ${batch.batchNumber}`}
                        >
                          <Pencil size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn-danger btn-xs"
                          onClick={() => onDeleteBatch(batch)}
                          title={`Delete batch ${batch.batchNumber}`}
                          aria-label={`Delete batch ${batch.batchNumber}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
