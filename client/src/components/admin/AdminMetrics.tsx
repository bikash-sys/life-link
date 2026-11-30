import React from 'react';
import { Clock, CheckCircle2, XCircle, Building2, Users } from 'lucide-react';

interface AdminMetricsProps {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalHospitals: number;
  totalUsers?: number;
}

export const AdminMetrics: React.FC<AdminMetricsProps> = ({
  pendingCount,
  approvedCount,
  rejectedCount,
  totalHospitals,
  totalUsers,
}) => {
  return (
    <div className="admin-metrics-grid">
      <div className="admin-metric-card pending-card">
        <div className="admin-metric-header">
          <span className="admin-metric-title">Pending Reviews</span>
          <div className="admin-metric-icon-wrap icon-amber">
            <Clock size={18} />
          </div>
        </div>
        <div className="admin-metric-value text-amber">{pendingCount}</div>
        <p className="admin-metric-subtext">Awaiting administrative authorization</p>
      </div>

      <div className="admin-metric-card approved-card">
        <div className="admin-metric-header">
          <span className="admin-metric-title">Approved Facilities</span>
          <div className="admin-metric-icon-wrap icon-green">
            <CheckCircle2 size={18} />
          </div>
        </div>
        <div className="admin-metric-value text-green">{approvedCount}</div>
        <p className="admin-metric-subtext">Active network participants</p>
      </div>

      <div className="admin-metric-card rejected-card">
        <div className="admin-metric-header">
          <span className="admin-metric-title">Rejected Applications</span>
          <div className="admin-metric-icon-wrap icon-red">
            <XCircle size={18} />
          </div>
        </div>
        <div className="admin-metric-value text-red">{rejectedCount}</div>
        <p className="admin-metric-subtext">Blocked or non-compliant</p>
      </div>

      <div className="admin-metric-card total-card">
        <div className="admin-metric-header">
          <span className="admin-metric-title">Total Institutions</span>
          <div className="admin-metric-icon-wrap icon-blue">
            <Building2 size={18} />
          </div>
        </div>
        <div className="admin-metric-value text-navy">{totalHospitals}</div>
        <p className="admin-metric-subtext">Lifetime registered institutions</p>
      </div>

      {typeof totalUsers === 'number' && totalUsers > 0 && (
        <div className="admin-metric-card users-card">
          <div className="admin-metric-header">
            <span className="admin-metric-title">Registered Users</span>
            <div className="admin-metric-icon-wrap icon-slate">
              <Users size={18} />
            </div>
          </div>
          <div className="admin-metric-value text-slate">{totalUsers}</div>
          <p className="admin-metric-subtext">Platform clinical users & donors</p>
        </div>
      )}
    </div>
  );
};
