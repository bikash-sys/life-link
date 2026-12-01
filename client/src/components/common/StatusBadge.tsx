import React from 'react';
import { InventoryHealthStatus, MedicineStatus } from '../../types';
import { RequestStatus, UrgencyLevel } from '../../types/api';

interface StatusBadgeProps {
  status: InventoryHealthStatus | MedicineStatus | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const normalized = status.toLowerCase();

  let variantClass = 'badge-healthy';
  let dotColor = '#16a34a';

  if (normalized === 'critical' || normalized === 'out of stock' || normalized === 'expired') {
    variantClass = 'badge-critical';
    dotColor = '#dc2626';
  } else if (normalized === 'low' || normalized === 'warning' || normalized === 'quarantined') {
    variantClass = 'badge-warning';
    dotColor = '#d97706';
  } else if (normalized === 'healthy' || normalized === 'available') {
    variantClass = 'badge-healthy';
    dotColor = '#16a34a';
  } else {
    variantClass = 'badge-neutral';
    dotColor = '#64748b';
  }

  return (
    <span className={`status-badge ${variantClass} size-${size}`}>
      <span className="badge-dot" style={{ backgroundColor: dotColor }} />
      <span className="badge-text">{status}</span>
    </span>
  );
};

const REQUEST_STATUS_CLASS: Record<RequestStatus, string> = {
  PENDING: 'badge-amber',
  APPROVED: 'badge-sky',
  RESERVED: 'badge-sky',
  PARTIALLY_FULFILLED: 'badge-purple',
  FULFILLED: 'badge-emerald',
  REJECTED: 'badge-crimson',
  CANCELLED: 'badge-slate',
  EXPIRED: 'badge-slate',
};

const URGENCY_CLASS: Record<UrgencyLevel, string> = {
  NORMAL: 'badge-slate',
  URGENT: 'badge-amber',
  CRITICAL: 'badge-crimson',
};

export const RequestStatusBadge: React.FC<{ status: RequestStatus }> = ({ status }) => (
  <span className={`status-badge ${REQUEST_STATUS_CLASS[status] || 'badge-slate'}`}>
    {status.replace(/_/g, ' ')}
  </span>
);

export const UrgencyBadge: React.FC<{ urgency: UrgencyLevel }> = ({ urgency }) => (
  <span className={`status-badge ${URGENCY_CLASS[urgency] || 'badge-slate'}`}>
    {urgency}
  </span>
);
