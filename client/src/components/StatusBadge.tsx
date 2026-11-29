import React from 'react';
import { RequestStatus, UrgencyLevel } from '../types/api';

const STATUS_CLASS: Record<RequestStatus, string> = {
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

export const StatusBadge: React.FC<{ status: RequestStatus }> = ({ status }) => (
  <span className={`status-badge ${STATUS_CLASS[status] || 'badge-slate'}`}>
    {status.replace(/_/g, ' ')}
  </span>
);

export const UrgencyBadge: React.FC<{ urgency: UrgencyLevel }> = ({ urgency }) => (
  <span className={`status-badge ${URGENCY_CLASS[urgency] || 'badge-slate'}`}>
    {urgency}
  </span>
);

