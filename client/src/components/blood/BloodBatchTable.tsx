import React from 'react';
import { Eye, AlertTriangle } from 'lucide-react';
import { BloodBatchItem } from '../../types';
import { StatusBadge } from '../common/StatusBadge';

interface BloodBatchTableProps {
  batches: BloodBatchItem[];
  onInspectBatch: (batch: BloodBatchItem) => void;
  onResetFilters: () => void;
}

export const BloodBatchTable: React.FC<BloodBatchTableProps> = ({
  batches,
  onInspectBatch,
  onResetFilters,
}) => {
  // Empty State Check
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

  // Reference date for expiration highlighting (2026-11-16)
  const today = new Date('2026-11-16');
  const sevenDaysAhead = new Date('2026-11-23');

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
            const isExpiringSoon = expDate >= today && expDate <= sevenDaysAhead;
            const isExpired = expDate < today;

            return (
              <tr key={batch.id} className="table-row batch-table-row">
                {/* Batch ID */}
                <td>
                  <div className="batch-id-cell">
                    <span className="batch-number font-mono">{batch.batchNumber}</span>
                    <span className="batch-facility-sub">{batch.facilityName}</span>
                  </div>
                </td>

                {/* Blood Group */}
                <td>
                  <span className={`blood-group-badge blood-group-${batch.bloodGroup.replace('+', 'pos').replace('-', 'neg')}`}>
                    {batch.bloodGroup}
                  </span>
                </td>

                {/* Component Type */}
                <td>
                  <div className="component-cell">
                    <span className="component-primary-name">{batch.componentName}</span>
                    <span className="component-code-pill">{batch.componentCode}</span>
                  </div>
                </td>

                {/* Collection Date */}
                <td>
                  <span className="date-cell font-mono">{batch.collectionDate}</span>
                </td>

                {/* Expiry Date */}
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
                  </div>
                </td>

                {/* Units */}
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

                {/* Storage Location */}
                <td>
                  <span className="storage-location-tag">{batch.storageLocation}</span>
                </td>

                {/* Stock Status */}
                <td>
                  <StatusBadge status={batch.healthStatus} size="sm" />
                </td>

                {/* Actions */}
                <td className="text-center">
                  <button
                    type="button"
                    className="btn-action-inspect"
                    onClick={() => onInspectBatch(batch)}
                    title={`Inspect batch ${batch.batchNumber} cold-chain & safety specs`}
                    aria-label={`Inspect batch ${batch.batchNumber}`}
                  >
                    <Eye size={15} />
                    <span>Inspect</span>
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
