import React from 'react';
import { InventoryHealthStatus, MedicineStatus } from '../../types';

interface StatusBadgeProps {
  status: InventoryHealthStatus | MedicineStatus | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const normalized = status.toLowerCase();

  let variantClass = 'badge-healthy';
  let dotColor = '#5c8a66';

  if (normalized === 'critical' || normalized === 'out of stock') {
    variantClass = 'badge-critical';
    dotColor = '#b8503a';
  } else if (normalized === 'low' || normalized === 'warning') {
    variantClass = 'badge-warning';
    dotColor = '#c68a3f';
  } else if (normalized === 'healthy' || normalized === 'available') {
    variantClass = 'badge-healthy';
    dotColor = '#5c8a66';
  } else {
    variantClass = 'badge-neutral';
    dotColor = '#657166';
  }

  return (
    <span className={`status-badge ${variantClass} size-${size}`}>
      <span className="badge-dot" style={{ backgroundColor: dotColor }} />
      <span className="badge-text">{status}</span>
    </span>
  );
};

