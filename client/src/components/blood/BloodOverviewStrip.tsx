import React from 'react';
import { BloodBatchItem } from '../../types';
import { BLOOD_GROUP_THRESHOLDS } from '../../utils/inventoryConstants';

interface BloodOverviewStripProps {
  batches: BloodBatchItem[];
}

export const BloodOverviewStrip: React.FC<BloodOverviewStripProps> = ({ batches }) => {
  const totalAvailableUnits = batches.reduce((acc, b) => acc + b.availableUnits, 0);
  const totalActiveBatches = batches.filter((b) => b.status === 'AVAILABLE').length;

  const groupTotals: Record<string, number> = {};
  batches.forEach((b) => {
    groupTotals[b.bloodGroup] = (groupTotals[b.bloodGroup] || 0) + b.availableUnits;
  });

  const belowReserveGroups = Object.entries(BLOOD_GROUP_THRESHOLDS)
    .filter(([grp, threshold]) => (groupTotals[grp] || 0) < threshold)
    .map(([grp]) => grp);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sevenDaysAhead = new Date(today);
  sevenDaysAhead.setDate(sevenDaysAhead.getDate() + 7);

  const expiringSoonBatches = batches.filter((b) => {
    const exp = new Date(b.expiryDate);
    return b.status === 'AVAILABLE' && exp >= today && exp <= sevenDaysAhead;
  });

  return (
    <div className="blood-overview-strip" aria-label="Blood inventory summary statistics">
      <div className="overview-metric-cell">
        <span className="overview-label">Total Available Units</span>
        <div className="overview-value-row">
          <span className="overview-value">{totalAvailableUnits.toLocaleString()}</span>
          <span className="overview-unit">Units</span>
        </div>
        <span className="overview-note">Across active hospital component batches</span>
      </div>

      <div className="overview-divider" aria-hidden="true" />

      <div className="overview-metric-cell">
        <span className="overview-label">Active Batches</span>
        <div className="overview-value-row">
          <span className="overview-value">{totalActiveBatches}</span>
          <span className="overview-unit">Batches</span>
        </div>
        <span className="overview-note">PRBC, Whole Blood, Platelets, Plasma, Cryo</span>
      </div>

      <div className="overview-divider" aria-hidden="true" />

      <div className="overview-metric-cell">
        <span className="overview-label">Groups Below Safe Reserve</span>
        <div className="overview-value-row">
          <span className="overview-value text-critical">
            {belowReserveGroups.length} Groups
          </span>
        </div>
        <span className="overview-note">
          {belowReserveGroups.length > 0
            ? `Critical: ${belowReserveGroups.join(', ')}`
            : 'All 8 groups within safe threshold'}
        </span>
      </div>

      <div className="overview-divider" aria-hidden="true" />

      <div className="overview-metric-cell">
        <span className="overview-label">Batches Expiring Soon (≤ 7d)</span>
        <div className="overview-value-row">
          <span className={`overview-value ${expiringSoonBatches.length > 0 ? 'text-warning' : ''}`}>
            {expiringSoonBatches.length} Batches
          </span>
        </div>
        <span className="overview-note">
          {expiringSoonBatches.length > 0
            ? `${expiringSoonBatches.map((b) => `${b.componentCode} (${b.bloodGroup})`).join(', ')}`
            : 'No immediate batch expirations pending'}
        </span>
      </div>
    </div>
  );
};
