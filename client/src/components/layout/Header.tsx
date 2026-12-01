import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Bell, Building2, UserCircle, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../api/client';

interface HeaderProps {
  onToggleSidebar: () => void;
  title?: string;
  subtitle?: string;
}

function getRoleDisplayLabel(role?: string): string {
  switch (role) {
    case 'ADMIN':
      return 'Platform Admin';
    case 'HOSPITAL':
      return 'Hospital Account';
    case 'FACILITY_STAFF':
    case 'FACILITY_ADMIN':
      return 'Facility Staff';
    case 'USER':
      return 'Patient / Donor';
    default:
      return 'Public Visitor';
  }
}

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  title = 'Dashboard',
  subtitle = 'Overview of blood and essential medicine availability.',
}) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alerts, setAlerts] = useState<Array<{ id: string; text: string; path: string }>>([]);

  useEffect(() => {
    let active = true;
    apiClient
      .getDashboardSummary()
      .then((summary) => {
        if (!active) return;
        const nextAlerts: Array<{ id: string; text: string; path: string }> = [];

        const criticalGroups = summary.bloodGroups
          .filter((g) => g.status === 'Critical')
          .map((g) => g.bloodGroup);
        if (criticalGroups.length > 0) {
          nextAlerts.push({
            id: 'blood-critical',
            text: `Critical blood reserve: ${criticalGroups.join(', ')}`,
            path: '/blood-inventory',
          });
        }

        if (summary.metrics.expiringBloodBatchesCount > 0) {
          nextAlerts.push({
            id: 'blood-expiring',
            text: `${summary.metrics.expiringBloodBatchesCount} blood batch(es) expiring within 7 days`,
            path: '/blood-inventory',
          });
        }

        if (summary.metrics.lowStockMedicinesCount > 0) {
          nextAlerts.push({
            id: 'med-low',
            text: `${summary.metrics.lowStockMedicinesCount} medicine batch(es) running low`,
            path: '/medicine-inventory',
          });
        }

        setAlerts(nextAlerts);
      })
      .catch(() => {
        // Ignore silent alert fetch failures when backend is unavailable
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="app-header" aria-label="Page header">
      <div className="header-left">
        <button
          type="button"
          className="mobile-menu-toggle"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation menu"
        >
          <Menu size={22} />
        </button>
        <div>
          <h1 className="header-title">{title}</h1>
          <p className="header-subtitle">{subtitle}</p>
        </div>
      </div>

      <div className="header-right">
        {/* Facility Pill */}
        <button
          type="button"
          className="facility-indicator"
          title="View registered healthcare facilities"
          onClick={() => navigate('/facilities')}
          style={{ cursor: 'pointer' }}
        >
          <Building2 size={15} className="facility-icon" />
          <span className="facility-name">
            {user?.facilityName || 'Central Healthcare Network'}
          </span>
        </button>

        {/* Interactive Notification Icon */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="btn-notification"
            aria-label={`View notifications (${alerts.length} alerts)`}
            aria-expanded={alertsOpen}
            title="View active inventory alerts"
            onClick={() => setAlertsOpen((prev) => !prev)}
          >
            <Bell size={19} />
            {alerts.length > 0 && (
              <span className="notification-badge" aria-hidden="true">
                {alerts.length}
              </span>
            )}
          </button>

          {alertsOpen && (
            <div className="alerts-popover" role="region" aria-label="Inventory alerts">
              <div className="alerts-popover-header">
                <strong>Inventory Alerts</strong>
                <button
                  type="button"
                  className="banner-close-btn"
                  onClick={() => setAlertsOpen(false)}
                  aria-label="Close alerts"
                >
                  ✕
                </button>
              </div>
              {alerts.length === 0 ? (
                <p className="alerts-empty-text">No critical shortages or expiring batches reported.</p>
              ) : (
                <ul className="alerts-list">
                  {alerts.map((alert) => (
                    <li key={alert.id}>
                      <button
                        type="button"
                        className="alerts-item-btn"
                        onClick={() => {
                          setAlertsOpen(false);
                          navigate(alert.path);
                        }}
                      >
                        <AlertTriangle size={14} className="text-red" style={{ flexShrink: 0 }} />
                        <span>{alert.text}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* User Pill -> opens Settings */}
        <button
          type="button"
          className="header-user-pill"
          title={user ? `Account settings for ${user.email}` : 'Sign in to LifeLink'}
          onClick={() => navigate(user ? '/settings' : '/login')}
          style={{ background: 'transparent', border: '1px solid transparent', cursor: 'pointer', textAlign: 'left' }}
        >
          <div className="header-user-avatar">
            <UserCircle size={28} />
          </div>
          <div className="header-user-text">
            <span className="header-user-name">{user?.name || 'Sign In'}</span>
            <span className="header-user-role">{getRoleDisplayLabel(user?.role)}</span>
          </div>
        </button>
      </div>
    </header>
  );
};
